#!/usr/bin/env node
/**
 * Tests for lib/native-app.ts: only the SocialMate Android app gets Google's
 * answer through its own link (studio.socialmate.app://auth/callback).
 *
 * Until Nov 29, 2026 the login page tested /Android/i against the user agent,
 * so every Android browser was sent to a link only the app can open, and
 * nobody signing in with Google on an Android phone got in.
 *
 *   node scripts/test-native-app.mjs
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(root, 'package.json'))
const ts = require('typescript')
const read = p => readFileSync(join(root, p), 'utf8')

const mod = { exports: {} }
new Function('module', 'exports', 'require', ts.transpileModule(read('lib/native-app.ts'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText)(mod, mod.exports, require)
const { isAndroidApp } = mod.exports

const UA = {
  chromeAndroid: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  samsung: 'Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
  firefoxAndroid: 'Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0',
  androidWebView: 'Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/AP2A.240905.003; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  desktop: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
}

test('an Android browser is not the app', () => {
  for (const ua of [UA.chromeAndroid, UA.samsung, UA.firefoxAndroid]) {
    assert.equal(isAndroidApp(ua, {}), false, ua)
    assert.equal(isAndroidApp(ua, undefined), false, ua)
  }
  assert.equal(isAndroidApp(UA.iphone, {}), false)
  assert.equal(isAndroidApp(UA.desktop, {}), false)
  assert.equal(isAndroidApp(undefined, undefined), false)
})

test('the app is known by its Capacitor bridge, or by its WebView', () => {
  assert.equal(isAndroidApp(UA.chromeAndroid, { androidBridge: {} }), true, 'Capacitor\'s Android bridge')
  assert.equal(isAndroidApp(UA.chromeAndroid, { Capacitor: { isNativePlatform: () => true } }), true)
  assert.equal(isAndroidApp(UA.desktop, { Capacitor: { isNativePlatform: () => false } }), false, 'Capacitor on the web is not native')
  assert.equal(isAndroidApp(UA.androidWebView, {}), true, 'an Android WebView, before the bridge is there')
  assert.equal(isAndroidApp(UA.chromeAndroid, { Capacitor: { isNativePlatform: () => { throw new Error('x') } } }), false)
})

test('wiring: the login page asks isAndroidApp, never the bare user agent', () => {
  const src = read('app/login/page.tsx')
  assert.match(src, /import \{ isAndroidApp \} from '@\/lib\/native-app'/)
  assert.match(src, /const inAndroidApp = isAndroidApp\(navigator\.userAgent, window\)/)
  assert.match(src, /const callbackUrl = inAndroidApp\s*\?\s*'studio\.socialmate\.app:\/\/auth\/callback'/)
  assert.doesNotMatch(src, /\/Android\/i\.test\(navigator\.userAgent\)/)

  // Nothing else may send a browser to the app's link.
  for (const file of ['app/signup/page.tsx', 'app/partners/page.tsx']) {
    assert.doesNotMatch(read(file), /studio\.socialmate\.app:\/\//, file)
  }
})
