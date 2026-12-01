import { 
  collection, 
  doc, 
  getDoc,
  setDoc, 
  updateDoc, 
  deleteDoc, 
  onSnapshot, 
  query, 
  orderBy,
  serverTimestamp,
  getDocs,
  writeBatch,
  arrayUnion
} from 'firebase/firestore';
import { db } from './firebase';
import { 
  User, 
  Expense, 
  Bill, 
  RoomDeposit, 
  SettlementRecord, 
  AppNotification, 
  MemberInvite, 
  ChatMessage,
  FlatGroup
} from '../types';
import { 
  INITIAL_USERS, 
  INITIAL_EXPENSES, 
  INITIAL_BILLS, 
  INITIAL_ROOM_DEPOSITS, 
  INITIAL_SETTLEMENTS, 
  INITIAL_NOTIFICATIONS, 
  INITIAL_INVITES, 
  INITIAL_CHAT_MESSAGES,
  INITIAL_FLATS
} from '../data/initialData';

// Firestore Collection Names
export const FLATS_COLLECTION = 'flats';
export const USERS_COLLECTION = 'users';
export const EXPENSES_COLLECTION = 'expenses';
export const BILLS_COLLECTION = 'bills';
export const DEPOSITS_COLLECTION = 'deposits';
export const SETTLEMENTS_COLLECTION = 'settlements';
export const NOTIFICATIONS_COLLECTION = 'notifications';
export const INVITES_COLLECTION = 'invites';
export const CHATS_COLLECTION = 'chat_messages';

/**
 * No-op — seeding removed. All data comes from real user input via Firestore.
 */
export async function seedInitialFirestoreData() {
  // Nothing to seed — app starts clean
}

// ---------------- Real-time Listeners ----------------

export function subscribeToFlats(onUpdate: (flats: FlatGroup[]) => void) {
  const q = collection(db, FLATS_COLLECTION);
  return onSnapshot(q, (snapshot) => {
    const list: FlatGroup[] = [];
    snapshot.forEach((d) => list.push({ ...(d.data() as FlatGroup), id: d.id }));
    onUpdate(list);
  }, (err) => console.error('Flats sub error:', err));
}

export function subscribeToUsers(onUpdate: (users: User[]) => void) {
  const q = collection(db, USERS_COLLECTION);
  return onSnapshot(q, (snapshot) => {
    const list: User[] = [];
    snapshot.forEach((d) => {
      const data = d.data() as User;
      // isCurrentUser must NEVER come from Firestore — it is set client-side
      // by the stored auth session. Stamping it here caused everyone to load
      // as the host whenever any user doc had isCurrentUser: true in the DB.
      list.push({ ...data, id: d.id, isCurrentUser: false });
    });
    onUpdate(list);
  }, (err) => console.error('Users sub error:', err));
}

export function subscribeToExpenses(onUpdate: (expenses: Expense[]) => void) {
  const q = collection(db, EXPENSES_COLLECTION);
  return onSnapshot(q, (snapshot) => {
    const list: Expense[] = [];
    snapshot.forEach((d) => list.push({ ...(d.data() as Expense), id: d.id }));
    // Sort descending by date/createdAt
    list.sort((a, b) => new Date(b.date || b.createdAt).getTime() - new Date(a.date || a.createdAt).getTime());
    onUpdate(list);
  }, (err) => console.error('Expenses sub error:', err));
}

export function subscribeToDeposits(onUpdate: (deposits: RoomDeposit[]) => void) {
  const q = collection(db, DEPOSITS_COLLECTION);
  return onSnapshot(q, (snapshot) => {
    const list: RoomDeposit[] = [];
    snapshot.forEach((d) => list.push({ ...(d.data() as RoomDeposit), id: d.id }));
    list.sort((a, b) => new Date(b.submittedAt || b.date).getTime() - new Date(a.submittedAt || a.date).getTime());
    onUpdate(list);
  }, (err) => console.error('Deposits sub error:', err));
}

export function subscribeToBills(onUpdate: (bills: Bill[]) => void) {
  const q = collection(db, BILLS_COLLECTION);
  return onSnapshot(q, (snapshot) => {
    const list: Bill[] = [];
    snapshot.forEach((d) => list.push({ ...(d.data() as Bill), id: d.id }));
    onUpdate(list);
  }, (err) => console.error('Bills sub error:', err));
}

export function subscribeToSettlements(onUpdate: (settlements: SettlementRecord[]) => void) {
  const q = collection(db, SETTLEMENTS_COLLECTION);
  return onSnapshot(q, (snapshot) => {
    const list: SettlementRecord[] = [];
    snapshot.forEach((d) => list.push({ ...(d.data() as SettlementRecord), id: d.id }));
    list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    onUpdate(list);
  }, (err) => console.error('Settlements sub error:', err));
}

export function subscribeToNotifications(onUpdate: (notifs: AppNotification[]) => void) {
  const q = collection(db, NOTIFICATIONS_COLLECTION);
  return onSnapshot(q, (snapshot) => {
    const list: AppNotification[] = [];
    snapshot.forEach((d) => list.push({ ...(d.data() as AppNotification), id: d.id }));
    onUpdate(list);
  }, (err) => console.error('Notifications sub error:', err));
}

export function subscribeToInvites(onUpdate: (invites: MemberInvite[]) => void) {
  const q = collection(db, INVITES_COLLECTION);
  return onSnapshot(q, (snapshot) => {
    const list: MemberInvite[] = [];
    snapshot.forEach((d) => list.push({ ...(d.data() as MemberInvite), id: d.id }));
    onUpdate(list);
  }, (err) => console.error('Invites sub error:', err));
}

export function subscribeToChatMessages(onUpdate: (messages: ChatMessage[]) => void) {
  const q = collection(db, CHATS_COLLECTION);
  return onSnapshot(q, (snapshot) => {
    const list: ChatMessage[] = [];
    snapshot.forEach((d) => list.push({ ...(d.data() as ChatMessage), id: d.id }));
    list.sort((a, b) => {
      const ta = a.createdAt || a.timestamp || '';
      const tb = b.createdAt || b.timestamp || '';
      return ta.localeCompare(tb);
    });
    // Always call onUpdate — even with empty array
    onUpdate(list);
  }, (err) => console.error('Chat sub error:', err));
}

// ---------------- Mutation Handlers ----------------

// Chat Messages
export async function sendChatMessageToDB(msg: Partial<ChatMessage>) {
  const id = msg.id || `msg-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
  const now = new Date();

  // Only store a compact avatar reference (http URL or short string).
  // Never store base64 data URIs (bloats the doc) or the default SVG.
  let avatarToStore = '';
  if (
    typeof msg.senderAvatar === 'string' &&
    msg.senderAvatar.startsWith('http') &&
    !msg.senderAvatar.startsWith('data:')
  ) {
    avatarToStore = msg.senderAvatar;
  }

  // Build message without undefined fields
  const newMsg: Record<string, unknown> = {
    id,
    senderId:    msg.senderId    || 'unknown',
    senderName:  msg.senderName  || 'User',
    senderAvatar: avatarToStore,
    recipientId: msg.recipientId || 'group',
    ...(msg.flatId ? { flatId: msg.flatId } : {}),
    text:        msg.text        || '',
    timestamp:   msg.timestamp   || now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    createdAt:   msg.createdAt   || now.toISOString(),
    type:        msg.type        || 'text',
    reactions:   msg.reactions   || {},
    deletedFor:  msg.deletedFor  || [],
    isDeletedForEveryone: false,
  };

  // Only include optional fields if they have actual values
  if (msg.amount     !== undefined) newMsg.amount     = msg.amount;
  if (msg.relatedId  !== undefined) newMsg.relatedId  = msg.relatedId;
  if (msg.seenBy     !== undefined) newMsg.seenBy     = msg.seenBy;

  await setDoc(doc(db, CHATS_COLLECTION, id), newMsg);
  return newMsg as unknown as ChatMessage;
}

export async function deleteMessageForEveryoneInDB(messageId: string) {
  const ref = doc(db, CHATS_COLLECTION, messageId);
  await updateDoc(ref, {
    isDeletedForEveryone: true,
    deletedAt: new Date().toISOString(),
    text: 'This message was deleted',
  });
}

export async function deleteMessageForMeInDB(messageId: string, currentUserId: string, currentDeletedFor: string[] = []) {
  const ref = doc(db, CHATS_COLLECTION, messageId);
  const updated = Array.from(new Set([...currentDeletedFor, currentUserId]));
  await updateDoc(ref, {
    deletedFor: updated,
  });
}

export async function markMessagesSeenInDB(messageIds: string[], userId: string) {
  if (!messageIds.length) return;
  const batch = writeBatch(db);
  for (const id of messageIds) {
    const ref = doc(db, CHATS_COLLECTION, id);
    // Use arrayUnion so we append userId without wiping other viewers
    batch.update(ref, { seenBy: arrayUnion(userId) });
  }
  await batch.commit().catch((err) => console.error('Mark seen DB error:', err));
}

export async function updateUserPresenceInDB(userId: string, data: { isOnline?: boolean; lastSeen?: string; typingInThread?: string | null }) {
  await updateDoc(doc(db, USERS_COLLECTION, userId), data).catch((err) => console.error('Presence update error:', err));
}

// Expenses
export async function saveExpenseToDB(expense: Expense) {
  const clean = Object.fromEntries(
    Object.entries(expense).filter(([, v]) => v !== undefined)
  );
  await setDoc(doc(db, EXPENSES_COLLECTION, expense.id), clean);
}

export async function updateExpenseInDB(expenseId: string, data: Partial<Expense>) {
  const clean = Object.fromEntries(
    Object.entries(data).filter(([, v]) => v !== undefined)
  );
  await updateDoc(doc(db, EXPENSES_COLLECTION, expenseId), clean);
}

export async function deleteExpenseFromDB(expenseId: string) {
  await deleteDoc(doc(db, EXPENSES_COLLECTION, expenseId));
}

// Room Deposits
export async function saveDepositToDB(deposit: RoomDeposit) {
  // Strip undefined fields — Firestore rejects them
  const clean = Object.fromEntries(
    Object.entries(deposit).filter(([, v]) => v !== undefined)
  );
  await setDoc(doc(db, DEPOSITS_COLLECTION, deposit.id), clean);
}

export async function updateDepositInDB(depositId: string, data: Partial<RoomDeposit>) {
  const clean = Object.fromEntries(
    Object.entries(data).filter(([, v]) => v !== undefined)
  );
  await updateDoc(doc(db, DEPOSITS_COLLECTION, depositId), clean);
}

// Bills
export async function saveBillToDB(bill: Bill) {
  const clean = Object.fromEntries(
    Object.entries(bill).filter(([, v]) => v !== undefined)
  );
  await setDoc(doc(db, BILLS_COLLECTION, bill.id), clean);
}

export async function updateBillInDB(billId: string, data: Partial<Bill>) {
  const clean = Object.fromEntries(
    Object.entries(data).filter(([, v]) => v !== undefined)
  );
  await updateDoc(doc(db, BILLS_COLLECTION, billId), clean);
}

// Settlements
export async function saveSettlementToDB(settlement: SettlementRecord) {
  const clean = Object.fromEntries(
    Object.entries(settlement).filter(([, v]) => v !== undefined)
  );
  await setDoc(doc(db, SETTLEMENTS_COLLECTION, settlement.id), clean);
}

// Users

/**
 * Fetch a single user document by ID directly from Firestore.
 * Returns null if the document doesn't exist yet.
 */
export async function getUserFromDB(userId: string): Promise<User | null> {
  try {
    const snap = await getDoc(doc(db, USERS_COLLECTION, userId));
    if (snap.exists()) return { ...(snap.data() as User), id: snap.id, isCurrentUser: false };
  } catch (err) {
    console.error('getUserFromDB error:', err);
  }
  return null;
}

/**
 * Find a user by email across the users collection.
 * Used on login when the local users[] array hasn't populated yet.
 */
export async function getUserByEmailFromDB(email: string): Promise<User | null> {
  try {
    const snap = await getDocs(collection(db, USERS_COLLECTION));
    const normalized = email.trim().toLowerCase();
    for (const d of snap.docs) {
      const u = d.data() as User;
      if (u.email?.toLowerCase() === normalized) {
        return { ...u, id: d.id, isCurrentUser: false };
      }
    }
  } catch (err) {
    console.error('getUserByEmailFromDB error:', err);
  }
  return null;
}

export async function saveUserToDB(user: User) {
  // Never persist isCurrentUser — it's client-only, set by the auth session.
  // Also strip null/undefined to keep Firestore docs clean.
  const { isCurrentUser: _strip, ...rest } = user;
  const clean = Object.fromEntries(
    Object.entries(rest).filter(([, v]) => v !== undefined && v !== null)
  );
  await setDoc(doc(db, USERS_COLLECTION, user.id), clean);
}

export async function updateUserInDB(userId: string, data: Partial<User>) {
  // Never write isCurrentUser to Firestore
  const { isCurrentUser: _strip, ...rest } = data;
  const clean = Object.fromEntries(
    Object.entries(rest).filter(([, v]) => v !== undefined && v !== null)
  );
  if (Object.keys(clean).length === 0) return;
  await updateDoc(doc(db, USERS_COLLECTION, userId), clean);
}

export async function deleteUserFromDB(userId: string) {
  await deleteDoc(doc(db, USERS_COLLECTION, userId));
}

// Invites
export async function saveInviteToDB(invite: MemberInvite) {
  await setDoc(doc(db, INVITES_COLLECTION, invite.id), invite);
}

export async function updateInviteInDB(inviteId: string, data: Partial<MemberInvite>) {
  await updateDoc(doc(db, INVITES_COLLECTION, inviteId), data);
}

/**
 * Delete ALL pending invites for a given email. Called when a member is
 * removed (cleanup) or re-invited (so only the newest invite/name remains).
 */
export async function deleteInvitesForEmail(email: string) {
  const normalized = email.trim().toLowerCase();
  const snap = await getDocs(collection(db, INVITES_COLLECTION));
  const stale = snap.docs.filter((d) => {
    const inv = d.data() as MemberInvite;
    return inv.email?.toLowerCase() === normalized && inv.status !== 'accepted';
  });
  const batch = writeBatch(db);
  stale.forEach((d) => batch.delete(d.ref));
  if (stale.length > 0) await batch.commit();
  return stale.length;
}

/**
 * Delete all chat messages sent BY a user (their chat history).
 * Called when a member is permanently removed from a flat.
 * Chunks deletions (Firestore batch limit: 500 writes).
 */
export async function deleteUserChatMessages(userId: string) {
  const snap = await getDocs(collection(db, CHATS_COLLECTION));
  const theirs = snap.docs.filter((d) => {
    const msg = d.data() as ChatMessage;
    return msg.senderId === userId;
  });
  for (let i = 0; i < theirs.length; i += 450) {
    const batch = writeBatch(db);
    theirs.slice(i, i + 450).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  return theirs.length;
}

/**
 * Delete all room deposits submitted BY a user.
 * Called when a member is permanently removed from a flat.
 */
export async function deleteUserDeposits(userId: string) {
  const snap = await getDocs(collection(db, DEPOSITS_COLLECTION));
  const theirs = snap.docs.filter((d) => {
    const dep = d.data() as RoomDeposit;
    return dep.userId === userId;
  });
  for (let i = 0; i < theirs.length; i += 450) {
    const batch = writeBatch(db);
    theirs.slice(i, i + 450).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  return theirs.length;
}

// Flats
export async function saveFlatToDB(flat: FlatGroup) {
  await setDoc(doc(db, FLATS_COLLECTION, flat.id), flat);
}

export async function updateFlatInDB(flatId: string, data: Partial<FlatGroup>) {
  await updateDoc(doc(db, FLATS_COLLECTION, flatId), data);
}

export async function addMemberEmailToFlat(flatId: string, email: string, currentEmails: string[] = []) {
  const normalized = email.trim().toLowerCase();
  if (!currentEmails.map((e) => e.toLowerCase()).includes(normalized)) {
    const updated = [...currentEmails, normalized];
    await updateDoc(doc(db, FLATS_COLLECTION, flatId), {
      memberEmails: updated,
    });
  }
}

/**
 * Wipe all data for a fresh start: delete all users except the host,
 * all invites, messages, expenses, deposits, notifications, and reset
 * the flat's member list to only the host email.
 * Designed to be called once from the app — retries on quota exhaustion.
 */
export async function wipeAllDataExceptHost(
  hostUserId: string,
  hostEmail: string,
  flatId: string,
) {
  const collectionsToWipe = [
    INVITES_COLLECTION,
    EXPENSES_COLLECTION,
    BILLS_COLLECTION,
    DEPOSITS_COLLECTION,
    SETTLEMENTS_COLLECTION,
    NOTIFICATIONS_COLLECTION,
    CHATS_COLLECTION,
  ];

  for (const colName of collectionsToWipe) {
    const snap = await getDocs(collection(db, colName));
    for (let i = 0; i < snap.docs.length; i += 450) {
      const batch = writeBatch(db);
      snap.docs.slice(i, i + 450).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  }

  // Delete all non-host users
  const usersSnap = await getDocs(collection(db, USERS_COLLECTION));
  const nonHostUsers = usersSnap.docs.filter((d) => d.id !== hostUserId);
  for (let i = 0; i < nonHostUsers.length; i += 450) {
    const batch = writeBatch(db);
    nonHostUsers.slice(i, i + 450).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }

  // Reset the flat
  await updateDoc(doc(db, FLATS_COLLECTION, flatId), {
    memberEmails: [hostEmail.toLowerCase()],
    removedMemberEmails: [],
    fundCollectionCall: null,
  });
}

// Notifications
export async function saveNotificationToDB(notif: AppNotification) {
  await setDoc(doc(db, NOTIFICATIONS_COLLECTION, notif.id), notif);
}

export async function updateNotificationInDB(notifId: string, data: Partial<AppNotification>) {
  await updateDoc(doc(db, NOTIFICATIONS_COLLECTION, notifId), data);
}
