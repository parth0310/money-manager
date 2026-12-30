import type { Book } from './book';

/** Raise this when the shape of Book changes, so old copies are ignored. */
const COPY_VERSION = 2;
const DATABASE = 'pfennig-data';
const STORE = 'copies';
const KEY = 'book';

/** The last loaded data, kept on this device for reading without internet. */
export interface DeviceCopy {
  userId: string;
  displayName: string;
  /** When the data was last up to date, in milliseconds. */
  savedAt: number;
  book: Book;
}

// One after another, so a slow save can never undo a later removal.
let queue: Promise<unknown> = Promise.resolve();

/** The copy is only a convenience, so a failure is never worth a message. */
function inTurn<T>(work: () => Promise<T>, fallback: T): Promise<T> {
  if (!('indexedDB' in globalThis)) return Promise.resolve(fallback);
  const result = queue.then(work).catch(() => fallback);
  queue = result;
  return result;
}

function finish<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error ?? new Error('Storage failed'));
    };
  });
}

/** Opens the storage for one task and closes it again. */
async function withStore<T>(
  mode: IDBTransactionMode,
  request: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const opening = indexedDB.open(DATABASE, 1);
  opening.onupgradeneeded = () => {
    opening.result.createObjectStore(STORE);
  };
  const database = await finish(opening);
  try {
    const transaction = database.transaction(STORE, mode);
    const completed = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => {
        resolve();
      };
      transaction.onabort = () => {
        reject(transaction.error ?? new Error('Storage failed'));
      };
    });
    const [result] = await Promise.all([
      finish(request(transaction.objectStore(STORE))),
      completed,
    ]);
    return result;
  } finally {
    database.close();
  }
}

export const saveDeviceCopy = (copy: DeviceCopy): Promise<void> =>
  inTurn(async () => {
    await withStore('readwrite', (store) =>
      store.put({ version: COPY_VERSION, ...copy }, KEY),
    );
  }, undefined);

/** Returns nothing for another user, an older format or an unreadable copy. */
export const readDeviceCopy = (userId: string): Promise<DeviceCopy | null> =>
  inTurn(async () => {
    const copy = (await withStore('readonly', (store) => store.get(KEY))) as
      (DeviceCopy & { version: number }) | undefined;
    return copy?.version === COPY_VERSION && copy.userId === userId
      ? copy
      : null;
  }, null);

export const removeDeviceCopy = (): Promise<void> =>
  inTurn(async () => {
    await withStore('readwrite', (store) => store.clear());
  }, undefined);
