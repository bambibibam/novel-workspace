import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' = dùng đường dẫn tương đối, nên website chạy được ở mọi địa chỉ
// (máy bạn, hoặc tenban.github.io/ten-repo/) mà không cần sửa gì khi đổi tên repository.
export default defineConfig({
  plugins: [react()],
  base: './',
})
