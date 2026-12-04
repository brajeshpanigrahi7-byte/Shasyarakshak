import {
  collection,
  addDoc,
  query,
  where,
  getDocs,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { getDb, isFirebaseConfigured } from './firebaseClient';
import { CommunityPost, CommunityReply, CropType } from '../types';
import { districtVariants } from '../data/districts';

export { isFirebaseConfigured };

const POSTS_COLLECTION = 'community_posts';
const REPLIES_COLLECTION = 'community_replies';

export async function fetchDistrictPosts(district: string): Promise<CommunityPost[]> {
  const db = getDb();
  if (!db) return [];

  // No orderBy here on purpose: where + orderBy on different fields needs a Firestore
  // composite index, and without it the whole query fails. We sort in the browser.
  // `in` matches every common spelling of the district (Balasore / Baleshwar / ବାଲେଶ୍ୱର).
  const q = query(collection(db, POSTS_COLLECTION), where('district', 'in', districtVariants(district)));
  const snap = await getDocs(q);
  const posts = snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      district: data.district,
      cropType: data.cropType,
      question: data.question,
      authorLabel: data.authorLabel,
      createdAt: (data.createdAt as Timestamp)?.toMillis?.() ?? Date.now(),
      replyCount: data.replyCount ?? 0,
    };
  });
  return posts.sort((a, b) => b.createdAt - a.createdAt).slice(0, 50);
}

export async function postQuestion(
  district: string,
  cropType: CropType,
  question: string,
  authorLabel: string
): Promise<void> {
  const db = getDb();
  if (!db) throw new Error('FIREBASE_NOT_CONFIGURED');

  await addDoc(collection(db, POSTS_COLLECTION), {
    district,
    cropType,
    question,
    authorLabel,
    replyCount: 0,
    createdAt: serverTimestamp(),
  });
}

export async function fetchReplies(postId: string): Promise<CommunityReply[]> {
  const db = getDb();
  if (!db) return [];

  const q = query(collection(db, REPLIES_COLLECTION), where('postId', '==', postId));
  const snap = await getDocs(q);
  const replies = snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      postId: data.postId,
      text: data.text,
      authorLabel: data.authorLabel,
      authorRole: data.authorRole, // undefined for legacy/farmer replies — backward compatible
      createdAt: (data.createdAt as Timestamp)?.toMillis?.() ?? Date.now(),
    };
  });
  return replies.sort((a, b) => a.createdAt - b.createdAt);
}

export async function postReply(
  postId: string,
  text: string,
  authorLabel: string,
  authorRole?: 'farmer' | 'officer'
): Promise<void> {
  const db = getDb();
  if (!db) throw new Error('FIREBASE_NOT_CONFIGURED');

  await addDoc(collection(db, REPLIES_COLLECTION), {
    postId,
    text,
    authorLabel,
    // Only persist authorRole when set — Firestore rejects `undefined` field values,
    // and the rules gate 'officer' replies to real officers.
    ...(authorRole ? { authorRole } : {}),
    createdAt: serverTimestamp(),
  });
  // Note: replyCount on the parent post is best-effort/display-only here; a Cloud Function
  // would keep it perfectly in sync, but that requires a paid Firebase plan to deploy.
}
