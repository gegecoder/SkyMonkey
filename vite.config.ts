import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

/**
 * 仅负责 UI 页面（弹窗 / 控制台）。
 * 内核 Service Worker、内容脚本由 scripts/build.mjs 使用 esbuild 单独打包，
 * 因为它们需要 ESM / IIFE 两种不同的产物形态。
 */
/** 商店审核构建（node scripts/build.mjs --store）不压缩，输出可读源码 */
const STORE = process.env.SKYMONKEY_STORE_BUILD === '1'

export default defineConfig({
  root: 'src/ui',
  base: './',
  publicDir: false,
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  /** 首轮压缩：esbuild 去空白/注释、缩短语法、局部标识符重命名；更彻底的混淆在构建后处理 */
  esbuild: {
    drop: STORE ? [] : ['debugger'],
    legalComments: STORE ? 'inline' : 'none',
  },
  build: {
    outDir: '../../dist/ui',
    emptyOutDir: false,
    target: 'chrome120',
    sourcemap: false,
    minify: STORE ? false : 'esbuild',
    cssMinify: STORE ? false : 'esbuild',
    /** 体积统计由 scripts/obfuscate.mjs 统一输出，省去 Vite 的重复 gzip 计算 */
    reportCompressedSize: false,
    /** 编辑器（CodeMirror）按需加载，独立分块略大属预期 */
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      input: {
        popup: fileURLToPath(new URL('./src/ui/popup.html', import.meta.url)),
        dashboard: fileURLToPath(new URL('./src/ui/dashboard.html', import.meta.url)),
        install: fileURLToPath(new URL('./src/ui/install.html', import.meta.url)),
      },
    },
  },
})
