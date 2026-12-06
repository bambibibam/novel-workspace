// Lớp truy cập IndexedDB (kho dữ liệu trong trình duyệt). Chỉ có một "ngăn" tên 'kv': khóa → giá trị.
// Mọi nơi khác trong web chỉ dùng các hàm dưới đây, không gọi IndexedDB trực tiếp.
const DB_NAME = 'novel-workspace'
const STORE = 'kv'
let opening = null

function open() {
  if (!opening) {
    opening = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => req.result.createObjectStore(STORE)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    // Xin trình duyệt đừng tự xóa dữ liệu khi máy đầy bộ nhớ (không bảo đảm, nên vẫn cần sao lưu)
    navigator.storage?.persist?.()
  }
  return opening
}

async function run(mode, work) {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const result = work(tx.objectStore(STORE))
    tx.oncomplete = () => resolve(result.get ? result.get() : result.result)
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

export const dbGet = (key) => run('readonly', (s) => s.get(key))
export const dbSet = (key, value) => run('readwrite', (s) => s.put(value, key))
export const dbKeys = () => run('readonly', (s) => s.getAllKeys())
export const dbDel = (key) => run('readwrite', (s) => s.delete(key))

// Lấy toàn bộ dữ liệu (dùng cho sao lưu)
export const dbAll = () => run('readonly', (s) => {
  const k = s.getAllKeys(), v = s.getAll()
  return { get: () => Object.fromEntries(k.result.map((key, i) => [key, v.result[i]])) }
})

// Thay toàn bộ dữ liệu bằng 'obj' trong MỘT giao dịch: lỗi giữa chừng thì dữ liệu cũ vẫn còn nguyên.
export const dbReplaceAll = (obj) => run('readwrite', (s) => {
  s.clear()
  Object.entries(obj).forEach(([k, v]) => s.put(v, k))
  return {}
})
