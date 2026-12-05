import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Compass,
  Footprints,
  MessageSquare,
  Plus,
  Search,
  Send,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  AvatarConfig,
  ChatMessage,
  CitizenAccountPublic,
  FriendContact,
  OnlineSquadMember,
} from '../types/civic';
import { DEFAULT_AVATAR_CONFIG } from '../utils/avatarData';
import { PixelAvatar } from './PixelAvatar';

interface FriendsChatPanelProps {
  citizenName: string;
  currentUsername?: string;
  avatar: AvatarConfig;
  friends: FriendContact[];
  onAddFriend: (friend: FriendContact) => void;
  activeCoWalkFriendName: string;
  friendCoWalking: boolean;
  onSelectCoWalkFriend: (name: string) => void;
  workplaceName?: string;
  onOpenCommuteMap: () => void;
}

function makeFriendRoomId(friend: FriendContact, currentUsername?: string): string {
  if (friend.username && currentUsername) {
    const pair = [friend.username.toLowerCase(), currentUsername.toLowerCase()].sort();
    return `dm:${pair[0]}__${pair[1]}`;
  }
  const slug = (friend.username || friend.name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `dm:${slug || 'ally'}`;
}

export const FriendsChatPanel: React.FC<FriendsChatPanelProps> = ({
  citizenName,
  currentUsername,
  avatar,
  friends,
  onAddFriend,
  activeCoWalkFriendName,
  friendCoWalking,
  onSelectCoWalkFriend,
  workplaceName,
  onOpenCommuteMap,
}) => {
  const [activeRoomId, setActiveRoomId] = useState<string>('squad-lounge');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<OnlineSquadMember[]>([]);
  const [socketState, setSocketState] = useState<'connecting' | 'connected' | 'reconnecting'>('connecting');
  const [draft, setDraft] = useState('');
  const [usernameSearch, setUsernameSearch] = useState('');
  const [searchResults, setSearchResults] = useState<CitizenAccountPublic[]>([]);
  const [searchingAccounts, setSearchingAccounts] = useState(false);
  const [lookupFeedback, setLookupFeedback] = useState<string | null>(null);
  const [showManualForm, setShowManualForm] = useState(false);
  const [newFriendName, setNewFriendName] = useState('');
  const [newFriendContact, setNewFriendContact] = useState('');
  const [showAddFriend, setShowAddFriend] = useState(false);

  const clientIdRef = useRef<string>(
    `usr_${Math.random().toString(36).slice(2, 8)}`
  );
  const wsRef = useRef<WebSocket | null>(null);
  const endOfMessagesRef = useRef<HTMLDivElement | null>(null);

  const activeRoomLabel = useMemo(() => {
    if (activeRoomId === 'squad-lounge') return 'Squad Lounge';
    const matched = friends.find((f) => makeFriendRoomId(f, currentUsername) === activeRoomId);
    return matched
      ? `${matched.name}${matched.username ? ` (@${matched.username})` : ` (${matched.relation})`}`
      : 'Direct Chat';
  }, [activeRoomId, currentUsername, friends]);

  // Search saved ECITY accounts when Add Friend drawer is open
  useEffect(() => {
    if (!showAddFriend) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearchingAccounts(true);
      try {
        const res = await fetch(
          `/api/accounts/search?q=${encodeURIComponent(usernameSearch.trim())}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as { accounts?: CitizenAccountPublic[] };
        if (!cancelled && Array.isArray(data.accounts)) {
          setSearchResults(data.accounts);
        }
      } catch {
        // Ignore network transient errors during typing
      } finally {
        if (!cancelled) setSearchingAccounts(false);
      }
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [showAddFriend, usernameSearch]);

  // Real WebSocket lifecycle with exponential backoff reconnect & idempotent message merge
  useEffect(() => {
    let disposed = false;
    let reconnectAttempt = 0;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (disposed) return;
      setSocketState(reconnectAttempt > 0 ? 'reconnecting' : 'connecting');

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws/friends`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) {
          ws.close();
          return;
        }
        reconnectAttempt = 0;
        setSocketState('connected');
        ws.send(
          JSON.stringify({
            type: 'room:join',
            roomId: activeRoomId,
            clientId: clientIdRef.current,
            displayName: citizenName || 'Citizen',
            species: avatar.species,
            furColor: avatar.furColor,
            coWalking: friendCoWalking,
          })
        );
      };

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(String(event.data)) as {
            type?: string;
            roomId?: string;
            messages?: ChatMessage[];
            message?: ChatMessage;
            onlineUsers?: OnlineSquadMember[];
          };

          if (payload.type === 'room:init' && payload.roomId === activeRoomId) {
            setMessages(Array.isArray(payload.messages) ? payload.messages : []);
            if (Array.isArray(payload.onlineUsers)) {
              setOnlineUsers(payload.onlineUsers);
            }
          } else if (payload.type === 'chat:message' && payload.message) {
            const incoming = payload.message;
            if (incoming.roomId === activeRoomId) {
              setMessages((prev) =>
                prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
              );
            }
          } else if (payload.type === 'presence:update' && Array.isArray(payload.onlineUsers)) {
            setOnlineUsers(payload.onlineUsers);
          }
        } catch {
          // Ignore invalid socket JSON
        }
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (disposed) return;
        setSocketState('reconnecting');
        const delayMs = Math.min(10000, 1000 * Math.pow(2, reconnectAttempt));
        reconnectAttempt += 1;
        reconnectTimer = window.setTimeout(connect, delayMs);
      };

      ws.onerror = () => {
        // Close triggers reconnect cleanly
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [activeRoomId]);

  // Sync live avatar/name/co-walking presence updates without tearing down socket
  useEffect(() => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: 'presence:update',
          displayName: citizenName || 'Citizen',
          species: avatar.species,
          furColor: avatar.furColor,
          coWalking: friendCoWalking,
        })
      );
    }
  }, [avatar.furColor, avatar.species, citizenName, friendCoWalking]);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    const ws = wsRef.current;
    if (!clean || !ws || ws.readyState !== WebSocket.OPEN) return;

    ws.send(
      JSON.stringify({
        type: 'chat:send',
        roomId: activeRoomId,
        text: clean,
        kind: 'text',
      })
    );
    setDraft('');
  };

  const handleSendCoWalkInvite = () => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    const dest = workplaceName || 'School / Work Route';
    ws.send(
      JSON.stringify({
        type: 'chat:send',
        roomId: activeRoomId,
        text: `Heading to ${dest} — walk together for +15% Dawn Coins!`,
        kind: 'cowalk_invite',
        routeLabel: dest,
      })
    );
  };

  const isAlreadyFriend = (username: string) =>
    friends.some((f) => f.username?.toLowerCase() === username.toLowerCase());

  const handleAddAccountFriend = (acc: CitizenAccountPublic) => {
    if (currentUsername && acc.username.toLowerCase() === currentUsername.toLowerCase()) {
      setLookupFeedback('That is your own account.');
      return;
    }
    if (isAlreadyFriend(acc.username)) {
      const existing = friends.find((f) => f.username?.toLowerCase() === acc.username.toLowerCase());
      if (existing) {
        setActiveRoomId(makeFriendRoomId(existing, currentUsername));
      }
      setShowAddFriend(false);
      return;
    }
    const created: FriendContact = {
      id: `fr_${acc.username.toLowerCase()}`,
      name: acc.displayName || acc.username,
      username: acc.username,
      contact: `@${acc.username}`,
      relation: 'Friend',
      avatar: { ...DEFAULT_AVATAR_CONFIG, ...acc.avatar },
      displayTitle: acc.displayTitle,
    };
    onAddFriend(created);
    setActiveRoomId(makeFriendRoomId(created, currentUsername));
    setLookupFeedback(`Added @${acc.username} to your friends list.`);
    setUsernameSearch('');
    setShowAddFriend(false);
  };

  const handleExactUsernameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupFeedback(null);
    const cleaned = usernameSearch.trim().replace(/^@+/, '');
    if (!cleaned) return;
    try {
      const res = await fetch(`/api/accounts/lookup/${encodeURIComponent(cleaned)}`);
      const data = (await res.json()) as { account?: CitizenAccountPublic; error?: string };
      if (!res.ok || !data.account) {
        setLookupFeedback(data.error || `No saved account found for "@${cleaned}".`);
        return;
      }
      handleAddAccountFriend(data.account);
    } catch {
      setLookupFeedback('Could not look up username right now.');
    }
  };

  const handleAddManualFriendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFriendName.trim()) return;
    const created: FriendContact = {
      id: `fr_${Date.now()}`,
      name: newFriendName.trim(),
      contact: newFriendContact.trim() || 'Squad Member',
      relation: 'Friend',
    };
    onAddFriend(created);
    setActiveRoomId(makeFriendRoomId(created, currentUsername));
    setNewFriendName('');
    setNewFriendContact('');
    setShowManualForm(false);
    setShowAddFriend(false);
  };

  const visibleSearchResults = searchResults.filter(
    (acc) => !currentUsername || acc.username.toLowerCase() !== currentUsername.toLowerCase()
  );

  return (
    <section aria-labelledby="friends-chat-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Left Sidebar: Channels, Friends & Live Squad Presence */}
      <aside className="lg:col-span-4 bg-white border-2 border-slate-200 rounded-xl p-5 space-y-5 flex flex-col justify-between">
        <div className="space-y-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-blue-700">Live Squad Messaging</p>
              <h2 id="friends-chat-heading" className="text-xl font-bold text-slate-900 mt-0.5">
                Friends Chat
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowAddFriend((v) => !v);
                setLookupFeedback(null);
              }}
              className="min-h-[36px] px-3 py-1.5 border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:border-slate-900 flex items-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Friend</span>
            </button>
          </div>

          {showAddFriend && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
              <form onSubmit={(e) => void handleExactUsernameSubmit(e)} className="space-y-2">
                <label htmlFor="friends-username-search" className="block text-[11px] font-bold text-slate-700">
                  Find Citizen by Username
                </label>
                <div className="flex gap-1.5">
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="friends-username-search"
                      type="text"
                      value={usernameSearch}
                      onChange={(e) => {
                        setUsernameSearch(e.target.value);
                        setLookupFeedback(null);
                      }}
                      placeholder="Search @username..."
                      className="w-full h-9 pl-8 pr-2.5 border-2 border-slate-300 bg-white text-xs text-slate-900"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-9 px-3 bg-blue-600 text-white border-2 border-slate-900 text-xs font-bold hover:bg-blue-500 whitespace-nowrap"
                  >
                    Add
                  </button>
                </div>
              </form>

              {lookupFeedback && (
                <p className="text-[11px] font-medium text-blue-700">{lookupFeedback}</p>
              )}

              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {searchingAccounts ? (
                  <p className="text-[11px] text-slate-500 py-1">Searching saved citizens...</p>
                ) : visibleSearchResults.length === 0 ? (
                  <p className="text-[11px] text-slate-500 py-1">
                    No matching saved accounts yet. Have your friend save an account at login/survey.
                  </p>
                ) : (
                  visibleSearchResults.map((acc) => {
                    const added = isAlreadyFriend(acc.username);
                    return (
                      <div
                        key={acc.username}
                        className="p-2 border border-slate-200 bg-white flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <PixelAvatar
                            config={{ ...DEFAULT_AVATAR_CONFIG, ...acc.avatar }}
                            size={30}
                            label={acc.displayName}
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {acc.displayName}
                            </p>
                            <p className="text-[11px] font-mono text-slate-500 truncate">
                              @{acc.username}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAddAccountFriend(acc)}
                          className={`px-2.5 py-1 border text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 ${
                            added
                              ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                              : 'border-slate-900 bg-blue-600 text-white hover:bg-blue-500'
                          }`}
                        >
                          {added ? (
                            <>
                              <Check className="w-3 h-3" />
                              <span>Added</span>
                            </>
                          ) : (
                            <>
                              <UserPlus className="w-3 h-3" />
                              <span>Add</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="pt-1 border-t border-slate-200 flex justify-between items-center">
                <button
                  type="button"
                  onClick={() => setShowManualForm((v) => !v)}
                  className="text-[11px] font-medium text-slate-600 hover:text-slate-900 underline"
                >
                  {showManualForm ? 'Hide manual contact' : 'Add manual contact instead'}
                </button>
              </div>

              {showManualForm && (
                <form onSubmit={handleAddManualFriendSubmit} className="space-y-2 pt-1">
                  <input
                    type="text"
                    required
                    value={newFriendName}
                    onChange={(e) => setNewFriendName(e.target.value)}
                    placeholder="Friend name"
                    className="w-full h-9 px-2.5 border-2 border-slate-300 bg-white text-xs text-slate-900"
                  />
                  <input
                    type="text"
                    value={newFriendContact}
                    onChange={(e) => setNewFriendContact(e.target.value)}
                    placeholder="Phone or email (optional)"
                    className="w-full h-9 px-2.5 border-2 border-slate-300 bg-white text-xs text-slate-900"
                  />
                  <button
                    type="submit"
                    className="w-full h-9 bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
                  >
                    Save Contact
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Chat Rooms */}
          <div className="space-y-2">
            <span className="block text-xs font-bold text-slate-700">Channels</span>
            <button
              type="button"
              onClick={() => setActiveRoomId('squad-lounge')}
              className={`w-full p-3 border text-left flex items-center justify-between gap-2 transition-colors ${
                activeRoomId === 'squad-lounge'
                  ? 'border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950/30'
                  : 'border-slate-200 bg-white text-slate-800 hover:border-slate-400'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <Users className="w-4 h-4 shrink-0" />
                <span className="text-xs font-semibold truncate">Squad Lounge</span>
              </span>
              <span className="text-[11px] font-mono text-slate-500 shrink-0">Public</span>
            </button>

            <div className="space-y-1.5 pt-1">
              <span className="block text-[11px] font-medium text-slate-500">Friends Direct Rooms</span>
              {friends.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  No friends added yet. Search a username above to add a friend.
                </p>
              ) : (
                friends.map((fr) => {
                  const roomKey = makeFriendRoomId(fr, currentUsername);
                  const active = activeRoomId === roomKey;
                  const isCoWalker = friendCoWalking && activeCoWalkFriendName === fr.name;
                  return (
                    <div
                      key={fr.id}
                      className={`p-2.5 border flex items-center justify-between gap-2 ${
                        active
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/30'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveRoomId(roomKey)}
                        className="flex-1 min-w-0 text-left flex items-center gap-2"
                      >
                        {fr.avatar && (
                          <PixelAvatar
                            config={{ ...DEFAULT_AVATAR_CONFIG, ...fr.avatar }}
                            size={28}
                            label={fr.name}
                          />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 truncate">{fr.name}</p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {fr.username ? `@${fr.username}` : fr.relation}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectCoWalkFriend(fr.name)}
                        className={`px-2.5 py-1 border text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                          isCoWalker
                            ? 'border-emerald-700 bg-emerald-600 text-white'
                            : 'border-slate-300 bg-slate-50 text-slate-700 hover:border-slate-900'
                        }`}
                      >
                        {isCoWalker ? 'Co-Walking' : 'Co-Walk'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Connected Squad Presence */}
          <div className="space-y-2 pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700">Online Now</span>
              <span className="font-mono text-slate-500 tabular-nums">{onlineUsers.length}</span>
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {onlineUsers.map((user) => (
                <div
                  key={user.clientId}
                  className="p-2 border border-slate-200 bg-slate-50 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <PixelAvatar
                      config={{
                        ...DEFAULT_AVATAR_CONFIG,
                        species: user.species,
                        furColor: user.furColor,
                      }}
                      size={28}
                      label={user.displayName}
                    />
                    <span className="text-xs font-semibold text-slate-900 truncate">
                      {user.displayName}
                      {user.clientId === clientIdRef.current ? ' (You)' : ''}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-500 shrink-0">
                    {user.coWalking ? 'Walking' : 'Online'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </aside>

      {/* Right Main Chat Pane */}
      <div className="lg:col-span-8 bg-white border-2 border-slate-200 rounded-xl p-5 flex flex-col justify-between min-h-[540px]">
        {/* Chat Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5 min-w-0">
            <MessageSquare className="w-5 h-5 text-blue-600 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-base font-display font-bold text-slate-900 truncate">
                {activeRoomLabel}
              </h3>
              <p className="text-xs text-slate-500 flex items-center gap-1.5">
                {socketState === 'connected' ? (
                  <>
                    <Wifi className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Live WebSocket Connected</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3.5 h-3.5 text-amber-600" />
                    <span>{socketState === 'reconnecting' ? 'Reconnecting...' : 'Connecting...'}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={socketState !== 'connected'}
              onClick={handleSendCoWalkInvite}
              className="min-h-[38px] px-3 py-1.5 border-2 border-slate-900 bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-500 disabled:opacity-45 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Footprints className="w-3.5 h-3.5" />
              <span>Send Co-Walk Invite (+15%)</span>
            </button>
          </div>
        </div>

        {/* Message Feed */}
        <div className="flex-1 overflow-y-auto py-4 space-y-3 max-h-[420px]">
          {messages.length === 0 ? (
            <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-6 space-y-2 text-slate-500">
              <MessageSquare className="w-7 h-7 text-slate-400" />
              <p className="text-sm font-bold text-slate-800">No messages in {activeRoomLabel} yet</p>
              <p className="text-xs max-w-md">
                Send a message or Co-Walk invite below. Any connected squad member in this room sees messages immediately over WebSockets.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isSelf = msg.senderId === clientIdRef.current;
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-3 ${isSelf ? 'flex-row-reverse text-right' : ''}`}
                >
                  <PixelAvatar
                    config={{
                      ...DEFAULT_AVATAR_CONFIG,
                      species: msg.senderSpecies,
                      furColor: msg.senderFurColor,
                    }}
                    size={36}
                    label={msg.senderName}
                  />
                  <div
                    className={`max-w-[78%] p-3.5 border rounded-lg space-y-1.5 ${
                      msg.kind === 'cowalk_invite'
                        ? 'border-emerald-600 bg-emerald-50 text-slate-900 dark:bg-emerald-950/30'
                        : isSelf
                          ? 'border-blue-600 bg-blue-50 text-slate-900 dark:bg-blue-950/30'
                          : 'border-slate-200 bg-slate-50 text-slate-900'
                    }`}
                  >
                    <div className={`flex items-center gap-2 text-[11px] text-slate-500 ${isSelf ? 'justify-end' : ''}`}>
                      <span className="font-bold text-slate-800">{msg.senderName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{msg.timestamp}</span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-900 leading-relaxed break-words">
                      {msg.text}
                    </p>
                    {msg.kind === 'cowalk_invite' && (
                      <div className={`pt-1 flex flex-wrap gap-2 ${isSelf ? 'justify-end' : ''}`}>
                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() => onSelectCoWalkFriend(msg.senderName)}
                            className="px-2.5 py-1 border-2 border-slate-900 bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-500"
                          >
                            Join Co-Walk (+15%)
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={onOpenCommuteMap}
                          className="px-2.5 py-1 border-2 border-slate-300 bg-white text-slate-800 text-[11px] font-bold hover:border-slate-900 flex items-center gap-1"
                        >
                          <Compass className="w-3 h-3" />
                          <span>Open Route Map</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={endOfMessagesRef} />
        </div>

        {/* Message Input Bar */}
        <form onSubmit={handleSendMessage} className="pt-4 border-t border-slate-100 flex items-center gap-2.5">
          <input
            type="text"
            value={draft}
            maxLength={500}
            disabled={socketState !== 'connected'}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              socketState === 'connected'
                ? `Message ${activeRoomLabel}...`
                : 'Connecting to live chat server...'
            }
            aria-label="Chat message"
            className="flex-1 h-11 px-3.5 border-2 border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={socketState !== 'connected' || !draft.trim()}
            className="min-h-[44px] px-4 py-2 border-2 border-slate-900 bg-blue-600 text-white text-xs sm:text-sm font-bold hover:bg-blue-500 disabled:opacity-45 flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </section>
  );
};
