#!/usr/bin/env node
/** 生成 dist/manifest.json */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'))

const manifest = {
  manifest_version: 3,
  name: 'SkyMonkey',
  short_name: 'SkyMonkey',
  version: pkg.version,
  description: 'SkyMonkey instant-feedback userscript manager',
  minimum_chrome_version: '120',
  default_locale: undefined,
  icons: {
    16: 'icons/icon-normal-16.png',
    32: 'icons/icon-normal-32.png',
    48: 'icons/icon-normal-48.png',
    128: 'icons/icon-normal-128.png',
  },
  action: {
    default_title: 'SkyMonkey',
    default_popup: 'ui/popup.html',
    default_icon: {
      16: 'icons/icon-normal-16.png',
      32: 'icons/icon-normal-32.png',
      48: 'icons/icon-normal-48.png',
      128: 'icons/icon-normal-128.png',
    },
  },
  background: {
    service_worker: 'kernel/index.js',
    type: 'module',
  },
  options_ui: {
    page: 'ui/dashboard.html',
    open_in_tab: true,
  },
  permissions: [
    'storage',
    'unlimitedStorage',
    'tabs',
    'cookies',
    'downloads',
    'notifications',
    'contextMenus',
    'userScripts',
    'alarms',
  ],
  host_permissions: ['<all_urls>'],
  content_scripts: [
    {
      matches: ['<all_urls>'],
      js: ['runtime/content.js'],
      run_at: 'document_start',
      all_frames: true,
      match_about_blank: false,
    },
  ],
  web_accessible_resources: [
    {
      resources: ['icons/*'],
      matches: ['<all_urls>'],
    },
  ],
}

delete manifest.default_locale
writeFileSync(path.join(ROOT, 'dist', 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
console.log('[manifest] dist/manifest.json')
