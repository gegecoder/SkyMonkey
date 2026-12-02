<template>
  <div class="shell">
    <nav class="rail" aria-label="主导航">
      <div class="rail-brand" title="SkyMonkey">
        <BrandMark :size="30" />
      </div>

      <button
        type="button"
        class="rail-btn"
        :class="{ active: view === 'scripts' }"
        :title="t('nav.scripts')"
        :aria-label="t('nav.scripts')"
        @click="selectView('scripts')"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <rect x="3" y="4" width="18" height="6" rx="2" />
          <rect x="3" y="14" width="18" height="6" rx="2" />
          <path d="M7 7h.01M7 17h.01" stroke-linecap="round" />
        </svg>
      </button>

      <button
        type="button"
        class="rail-btn"
        :class="{ active: view === 'settings' }"
        :title="t('nav.settings')"
        :aria-label="t('nav.settings')"
        @click="selectView('settings')"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <circle cx="12" cy="12" r="3" />
          <path
            d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h.09a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.09a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1Z"
          />
        </svg>
      </button>

      <button
        type="button"
        class="rail-btn"
        :class="{ active: view === 'tools' }"
        :title="t('nav.tools')"
        :aria-label="t('nav.tools')"
        @click="selectView('tools')"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <path
            d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76Z"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>

      <button
        type="button"
        class="rail-btn"
        :class="{ active: view === 'about' }"
        :title="t('nav.about')"
        :aria-label="t('nav.about')"
        @click="selectView('about')"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5M12 8h.01" stroke-linecap="round" />
        </svg>
      </button>

      <span class="rail-spacer" />

      <button type="button" class="rail-btn" :title="t('nav.extensions')" :aria-label="t('nav.extensions')" @click="openExtensions">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <path d="M14 4h6v6" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M20 4 11 13" stroke-linecap="round" />
          <path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" stroke-linecap="round" />
        </svg>
      </button>
    </nav>

    <aside class="sidebar">
      <template v-if="view === 'scripts'">
        <h2 class="side-title">{{ t('scripts.title') }}</h2>
        <nav class="side-nav" aria-label="脚本筛选">
          <button type="button" :class="{ active: filter === 'all' }" @click="filter = 'all'">
            <span>{{ t('side.all') }}</span><b>{{ aliveCount }}</b>
          </button>
          <button type="button" :class="{ active: filter === 'deleted' }" @click="filter = 'deleted'">
            <span>{{ t('side.trash') }}</span><b>{{ deletedCount }}</b>
          </button>
        </nav>
      </template>

      <template v-else-if="view === 'settings'">
        <h2 class="side-title">{{ t('settings.title') }}</h2>
        <nav class="side-nav" aria-label="设置分组">
          <button v-for="section in visibleSettingSections" :key="section.id" type="button" @click="scrollTo(section.id)">
            <span>{{ t(section.label) }}</span>
          </button>
        </nav>
      </template>

      <template v-else-if="view === 'tools'">
        <h2 class="side-title">{{ t('tools.title') }}</h2>
        <nav class="side-nav" aria-label="工具">
          <button type="button" @click="scrollTo('sec-backup')"><span>{{ t('tools.backup') }}</span></button>
          <button type="button" @click="scrollTo('sec-sync')"><span>{{ t('tools.sync') }}</span></button>
          <button type="button" @click="scrollTo('sec-config')"><span>{{ t('tools.config') }}</span></button>
          <button type="button" @click="scrollTo('sec-logs')"><span>{{ t('tools.logs') }}</span></button>
          <button type="button" @click="scrollTo('sec-diagnose')"><span>{{ t('tools.diagnose') }}</span></button>
        </nav>
      </template>

      <template v-else>
        <h2 class="side-title">{{ t('nav.about') }}</h2>
        <nav class="side-nav" aria-label="关于">
          <button type="button" @click="scrollTo('sec-about')"><span>{{ t('about.versionInfo') }}</span></button>
        </nav>
      </template>
    </aside>

    <main class="content">
      <!-- 脚本管理 -->
      <section v-if="view === 'scripts'" class="inner">
        <header class="page-head">
          <div>
            <nav class="crumbs" :aria-label="t('common.breadcrumb')">
              <span class="crumb">{{ t('common.appName') }}</span>
              <span class="crumb-sep">/</span>
              <span class="crumb">{{ t('scripts.title') }}</span>
              <span class="crumb-sep">/</span>
              <span class="crumb current">{{ filter === 'deleted' ? t('side.trash') : t('side.all') }}</span>
            </nav>
          </div>
        </header>

        <div v-if="caps && !caps.userScripts" class="alert">
          <div>
            <strong>{{ t('scripts.kernelOffTitle') }}</strong>
            <p>{{ t('scripts.kernelOffDesc') }}</p>
          </div>
          <button type="button" class="sk-btn" @click="openExtensions">{{ t('popup.openKernel') }}</button>
        </div>

        <div class="list-toolbar">
          <div class="view-toggle" role="group" :aria-label="t('scripts.listView')">
            <button type="button" :class="{ active: viewMode === 'list' }" :title="t('scripts.listView')" :aria-label="t('scripts.listView')" @click="setViewMode('list')">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M4 6h16M4 12h16M4 18h16" stroke-linecap="round" />
              </svg>
            </button>
            <button type="button" :class="{ active: viewMode === 'card' }" :title="t('scripts.cardView')" :aria-label="t('scripts.cardView')" @click="setViewMode('card')">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="4" y="4" width="7" height="7" rx="1" />
                <rect x="13" y="4" width="7" height="7" rx="1" />
                <rect x="4" y="13" width="7" height="7" rx="1" />
                <rect x="13" y="13" width="7" height="7" rx="1" />
              </svg>
            </button>
          </div>

          <label v-if="filter !== 'deleted'" class="state-filter">
            <select v-model="stateFilter" class="sk-select" :aria-label="t('scripts.colState')">
              <option value="">{{ t('scripts.stateAll') }}</option>
              <option value="enabled">{{ t('common.enabled') }}</option>
              <option value="disabled">{{ t('common.disabled') }}</option>
            </select>
          </label>

          <div class="head-tools">
            <input v-model="search" class="sk-input search" type="text" :placeholder="t('scripts.search')" />
            <button v-if="filter !== 'deleted'" type="button" class="sk-btn" @click="triggerImport">{{ t('scripts.import') }}</button>
            <button v-if="filter !== 'deleted'" type="button" class="sk-btn" @click="exportAll">{{ t('scripts.export') }}</button>
            <button v-if="filter !== 'deleted'" type="button" class="sk-btn primary" @click="newScript">{{ t('scripts.new') }}</button>
          </div>

          <span class="toolbar-spacer" />
          <span class="count">{{ t('scripts.selected', { count: selected.length }) }}</span>
        </div>

        <div v-if="store.loading" class="table">
          <div v-for="n in 4" :key="n" class="tr skeleton-row">
            <span class="sk-icon" /><span class="bar" /><span class="bar short" />
          </div>
        </div>

        <template v-else-if="viewMode === 'list'">
          <div class="table" :class="`density-${density}`">
            <div class="thead">
              <span class="col-check">
                <input type="checkbox" :checked="allSelected" :aria-label="t('scripts.selectAll')" @change="toggleSelectAll" />
              </span>
              <button type="button" class="sortable" @click="toggleSort('name')">
                {{ t('scripts.colScript') }} {{ sortMark('name') }}
              </button>
              <button type="button" class="sortable" @click="toggleSort('version')">
                {{ t('scripts.colVersion') }} {{ sortMark('version') }}
              </button>
              <span>{{ t('scripts.colHosts') }}</span>
              <span>{{ t('scripts.colTags') }}</span>
              <button type="button" class="sortable" @click="toggleSort('updatedAt')">
                {{ t('scripts.colUpdated') }} {{ sortMark('updatedAt') }}
              </button>
              <span>{{ t('scripts.colState') }}</span>
              <span>{{ t('scripts.colActions') }}</span>
            </div>

            <div
              v-for="(script, index) in scripts"
              :key="script.uuid"
              class="tr"
              :class="{ deleted: !!script.deletedAt, selected: selected.includes(script.uuid) }"
              role="button"
              tabindex="0"
              @click="script.deletedAt ? undefined : openDetail(script.uuid)"
              @keydown.enter="script.deletedAt ? undefined : openDetail(script.uuid)"
            >
              <span class="col-check" @click.stop>
                <input
                  type="checkbox"
                  :checked="selected.includes(script.uuid)"
                  :aria-label="`${t('scripts.selected', { count: 1 })} ${script.name}`"
                  @click="toggleSelect($event, script.uuid, index)"
                />
              </span>
              <div class="cell-script">
                <span class="sk-icon" :style="iconStyle(script.uuid)">{{ iconInitial(script.name) }}</span>
                <span class="script-text">
                  <span class="script-name">
                    <i class="sk-dot" :class="script.state" />
                    {{ script.name }}
                  </span>
                  <span class="script-desc">{{ script.description || t('scripts.noDescription') }}</span>
                </span>
              </div>
              <span class="cell-ver">v{{ script.version }}</span>
              <span class="cell-hosts" :title="script.matches.join('\n')">{{ urlHosts(script.matches, locale) }}</span>
              <span class="cell-tags">
                <span v-for="tag in script.tags.slice(0, 2)" :key="tag" class="sk-chip">{{ tag }}</span>
                <span v-if="script.tags.length > 2" class="sk-chip">+{{ script.tags.length - 2 }}</span>
                <span v-if="script.tags.length === 0" class="muted">—</span>
              </span>
              <span class="cell-time">{{ relativeTime(script.updatedAt, locale) }}</span>
              <span class="cell-state">
                <span v-if="script.deletedAt" class="sk-chip">{{ t('side.trash') }}</span>
                <span v-else class="sk-chip state-chip" :class="script.enabled ? 'state-on' : 'state-off'">
                  {{ script.enabled ? t('common.enabled') : t('common.disabled') }}
                </span>
              </span>
              <span class="cell-actions" @click.stop>
                <span
                  v-if="!script.deletedAt"
                  class="row-switch"
                  :title="script.enabled ? t('scripts.disableHint', { name: script.name }) : t('scripts.enableHint', { name: script.name })"
                >
                  <ToggleSwitch
                    :model-value="script.enabled"
                    :label="`${t('common.enabled')} ${script.name}`"
                    @change="toggleScript(script, $event)"
                  />
                </span>
                <template v-if="script.deletedAt">
                  <button type="button" class="sk-btn ghost small" @click="restoreScript(script)">{{ t('common.restore') }}</button>
                  <button type="button" class="sk-btn ghost small danger-text" @click="purgeScript(script)">{{ t('common.delete') }}</button>
                </template>
                <template v-else>
                  <button type="button" class="sk-btn ghost small" @click="openEditor(script.uuid)">{{ t('common.edit') }}</button>
                  <button type="button" class="sk-btn ghost small danger-text" @click="removeScript(script)">{{ t('common.delete') }}</button>
                </template>
              </span>
            </div>

            <div v-if="scripts.length === 0" class="empty-row">
              {{ filter === 'deleted' ? t('scripts.emptyTrash') : search || stateFilter ? t('scripts.emptySearch') : t('scripts.emptyAll') }}
            </div>
          </div>

          <div v-if="scripts.length === 0 && !search && !stateFilter && filter !== 'deleted'" class="empty-actions">
            <button type="button" class="sk-btn" @click="installFromUrl">{{ t('popup.discover') }}</button>
            <button type="button" class="sk-btn primary" @click="newScript">{{ t('popup.newScript') }}</button>
          </div>
        </template>

        <div v-else class="cards">
          <article
            v-for="(script, index) in scripts"
            :key="script.uuid"
            class="script-card"
            :class="{ deleted: !!script.deletedAt }"
            role="button"
            tabindex="0"
            @click="script.deletedAt ? undefined : openDetail(script.uuid)"
            @keydown.enter="script.deletedAt ? undefined : openDetail(script.uuid)"
          >
            <header>
              <span class="sk-icon" :style="iconStyle(script.uuid)">{{ iconInitial(script.name) }}</span>
              <span class="card-title">
                <span class="script-name"><i class="sk-dot" :class="script.state" />{{ script.name }}</span>
                <span class="script-desc">v{{ script.version }} · {{ relativeTime(script.updatedAt, locale) }}</span>
              </span>
              <input
                type="checkbox"
                :checked="selected.includes(script.uuid)"
                :aria-label="script.name"
                @click.stop="toggleSelect($event, script.uuid, index)"
              />
            </header>
            <p class="card-desc">{{ script.description || t('scripts.noDescription') }}</p>
            <p class="card-hosts">{{ urlHosts(script.matches, locale) }}</p>
            <footer>
              <span class="card-left">
                <span class="card-actions" @click.stop>
                  <template v-if="script.deletedAt">
                    <button type="button" class="sk-btn ghost small" @click="restoreScript(script)">{{ t('common.restore') }}</button>
                    <button type="button" class="sk-btn ghost small danger-text" @click="purgeScript(script)">{{ t('common.delete') }}</button>
                  </template>
                  <template v-else>
                    <button type="button" class="sk-btn ghost small" @click="openEditor(script.uuid)">{{ t('common.edit') }}</button>
                    <button type="button" class="sk-btn ghost small danger-text" @click="removeScript(script)">{{ t('common.delete') }}</button>
                  </template>
                </span>
                <span class="card-tags">
                  <span v-for="tag in script.tags.slice(0, 3)" :key="tag" class="sk-chip">{{ tag }}</span>
                </span>
              </span>
              <span @click.stop>
                <ToggleSwitch
                  v-if="!script.deletedAt"
                  :model-value="script.enabled"
                  :label="`${t('common.enabled')} ${script.name}`"
                  @change="toggleScript(script, $event)"
                />
              </span>
            </footer>
          </article>
          <div v-if="scripts.length === 0" class="empty-row">{{ t('scripts.emptySearch') }}</div>
        </div>

        <div v-if="selected.length > 0 && filter !== 'deleted'" class="batch-bar">
          <span class="batch-count">{{ t('scripts.selected', { count: selected.length }) }}</span>
          <div class="batch-actions">
            <button type="button" class="sk-btn small" @click="batch('enable')">{{ t('scripts.batchEnable') }}</button>
            <button type="button" class="sk-btn small" @click="batch('disable')">{{ t('scripts.batchDisable') }}</button>
            <button type="button" class="sk-btn small" @click="batchTag">{{ t('scripts.batchTag') }}</button>
            <button type="button" class="sk-btn small" @click="exportSelected">{{ t('scripts.batchExport') }}</button>
            <button type="button" class="sk-btn small danger" @click="batchRemove">{{ t('scripts.batchDelete') }}</button>
            <button type="button" class="sk-btn ghost small" @click="clearSelection">{{ t('scripts.batchClear') }}</button>
          </div>
        </div>
      </section>

      <!-- 设置 -->
      <section v-else-if="view === 'settings'" class="inner">
        <header class="page-head">
          <div>
            <nav class="crumbs" :aria-label="t('common.breadcrumb')">
              <span class="crumb">{{ t('common.appName') }}</span>
              <span class="crumb-sep">/</span>
              <span class="crumb current">{{ t('settings.title') }}</span>
            </nav>
          </div>
        </header>

        <div class="settings-toolbar">
          <input v-model="settingsQuery" class="sk-input" type="text" :placeholder="t('settings.search')" />
          <button type="button" class="sk-btn" @click="resetAll">{{ t('settings.resetAll') }}</button>
        </div>

        <div v-if="settings" v-show="sectionHit(['界面外观', '外观', 'appearance', '主题', '强调色', '语言', '密度', 'theme', 'accent', 'locale', 'density'])" class="card" id="sec-appearance">
          <h2>{{ t('settings.appearance') }} <button type="button" class="reset" @click="resetAppearance">{{ t('common.reset') }}</button></h2>
          <label class="field" :class="{ hit: fieldHit(['主题', 'theme']) }">
            <span class="field-text">
              <span class="label">{{ t('settings.theme') }}</span>
              <span class="desc">{{ t('settings.themeDesc') }}</span>
            </span>
            <select class="sk-select" :value="settings.theme" @change="onThemeChange">
              <option value="dark">{{ t('settings.themeDark') }}</option>
              <option value="light">{{ t('settings.themeLight') }}</option>
              <option value="system">{{ t('settings.themeSystem') }}</option>
            </select>
          </label>
          <label class="field" :class="{ hit: fieldHit(['强调色', 'accent']) }">
            <span class="field-text">
              <span class="label">{{ t('settings.accent') }}</span>
              <span class="desc">{{ t('settings.accentDesc') }}</span>
            </span>
            <select class="sk-select" :value="settings.accent" @change="onAccentChange">
              <option value="orange">{{ t('settings.accentOrange') }}</option>
              <option value="gold">{{ t('settings.accentGold') }}</option>
              <option value="violet">{{ t('settings.accentViolet') }}</option>
            </select>
          </label>
          <label class="field" :class="{ hit: fieldHit(['语言', 'locale', 'language']) }">
            <span class="field-text">
              <span class="label">{{ t('settings.locale') }}</span>
              <span class="desc">{{ t('settings.localeDesc') }}</span>
            </span>
            <select class="sk-select" :value="settings.locale" @change="onLocaleChange">
              <option v-for="item in LOCALES" :key="item.code" :value="item.code">{{ item.label }}</option>
            </select>
          </label>
        </div>

        <div v-if="settings" v-show="sectionHit(['注入模式', '注入', 'iframe', 'injection', 'userscripts'])" class="card" id="sec-injection">
          <h2>{{ t('settings.injection') }} <button type="button" class="reset" @click="resetInjection">{{ t('common.reset') }}</button></h2>
          <label class="field" :class="{ hit: fieldHit(['高级模式', 'advanced']) }">
            <span class="field-text">
              <span class="label">{{ t('settings.advancedMode') }}</span>
              <span class="desc">{{ t('settings.advancedDesc') }}</span>
            </span>
            <ToggleSwitch :model-value="settings.advanced.enabled" @change="onAdvancedToggle" />
          </label>
          <template v-if="settings.advanced.enabled">
            <label class="field" :class="{ hit: fieldHit(['注入模式', 'injection']) }">
              <span class="field-text">
                <span class="label">{{ t('settings.injectionMode') }}</span>
                <span class="desc">{{ t('settings.injectionModeDesc') }}</span>
              </span>
              <select class="sk-select" :value="settings.injection.mode" @change="onInjectionModeChange">
                <option value="userscripts">userscripts</option>
                <option value="userscripts-dynamic" disabled>userscripts-dynamic</option>
                <option value="content" disabled>content</option>
              </select>
            </label>
          </template>
          <label class="field" :class="{ hit: fieldHit(['iframe', '框架']) }">
            <span class="field-text">
              <span class="label">{{ t('settings.allFrames') }}</span>
              <span class="desc">{{ t('settings.allFramesDesc') }}</span>
            </span>
            <ToggleSwitch :model-value="settings.injection.allFrames" @change="onAllFramesToggle" />
          </label>
        </div>

        <div v-if="settings" v-show="sectionHit(['窜天猴', '动效', '效果', '启用', 'enabled', 'style', 'firework', '点火', '音效', '重放', 'fx', 'sound'])" class="card" id="sec-fx">
          <h2>{{ t('settings.fx') }} <button type="button" class="reset" @click="resetFx">{{ t('common.reset') }}</button></h2>
          <label class="field" :class="{ hit: fieldHit(['启用', 'enabled']) }">
            <span class="field-text">
              <span class="label">{{ t('settings.fxEnabled') }}</span>
              <span class="desc">{{ t('settings.fxEnabledDesc') }}</span>
            </span>
            <ToggleSwitch :model-value="settings.fx.enabled" @change="onFxEnabledToggle" />
          </label>
          <label class="field" :class="{ hit: fieldHit(['效果', 'style']) }">
            <span class="field-text">
              <span class="label">{{ t('settings.fxStyle') }}</span>
              <span class="desc">{{ t('settings.fxStyleDesc') }}</span>
            </span>
            <select class="sk-select" :value="settings.fx.style" @change="onFxStyleChange">
              <option value="rocket">{{ t('settings.fxStyleRocket') }}</option>
              <option value="circle">{{ t('settings.fxStyleCircle') }}</option>
              <option value="heart">{{ t('settings.fxStyleHeart') }}</option>
              <option value="star">{{ t('settings.fxStyleStar') }}</option>
            </select>
          </label>
          <label class="field" :class="{ hit: fieldHit(['点火', '位置', 'ignite']) }">
            <span class="field-text">
              <span class="label">{{ t('settings.ignitePosition') }}</span>
              <span class="desc">{{ t('settings.ignitePositionDesc') }}</span>
            </span>
            <select class="sk-select" :value="settings.fx.ignitePosition" @change="onIgnitePositionChange">
              <option value="inline">{{ t('settings.igniteInline') }}</option>
              <option value="corner">{{ t('settings.igniteCorner') }}</option>
            </select>
          </label>
          <label class="field" :class="{ hit: fieldHit(['音效', 'sound']) }">
            <span class="field-text">
              <span class="label">{{ t('settings.sound') }}</span>
              <span class="desc">{{ t('settings.soundDesc') }}</span>
            </span>
            <span class="field-actions">
              <select class="sk-select" :value="settings.fx.sound.kind === 'custom' ? 'custom' : settings.fx.sound.kind" @change="onSoundChange">
                <option value="off">{{ t('settings.soundOff') }}</option>
                <option value="builtin">{{ t('settings.soundBuiltin') }}</option>
                <option value="custom">{{ t('settings.soundCustom') }}</option>
              </select>
              <button v-if="settings.fx.sound.kind === 'custom'" type="button" class="sk-btn" @click="triggerSoundUpload">
                {{ t('settings.soundReplace') }}
              </button>
            </span>
          </label>
          <label class="field" :class="{ hit: fieldHit(['重放', 'replay']) }">
            <span class="field-text">
              <span class="label">{{ t('settings.replayButton') }}</span>
              <span class="desc">{{ t('settings.replayButtonDesc') }}</span>
            </span>
            <ToggleSwitch :model-value="settings.advanced.showReplayButton" @change="onReplayToggle" />
          </label>
          <label class="field" :class="{ hit: fieldHit(['本页脚本', '浮层', 'panel']) }">
            <span class="field-text">
              <span class="label">{{ t('settings.pagePanel') }}</span>
              <span class="desc">{{ t('settings.pagePanelDesc') }}</span>
            </span>
            <ToggleSwitch :model-value="settings.pagePanel" @change="onPagePanelToggle" />
          </label>
        </div>

        <div v-if="settings" v-show="sectionHit(['其他设置', '回收站', '保留期', '数据', 'retention']) " class="card" id="sec-data">
          <h2>{{ t('settings.data') }} <button type="button" class="reset" @click="resetData">{{ t('common.reset') }}</button></h2>
          <label class="field" :class="{ hit: fieldHit(['回收站', 'retention']) }">
            <span class="field-text">
              <span class="label">{{ t('settings.retention') }}</span>
              <span class="desc">{{ t('settings.retentionDesc') }}</span>
            </span>
            <select class="sk-select" :value="String(settings.advanced.trashRetentionDays)" @change="onRetentionChange">
              <option value="7">{{ t('common.days', { days: 7 }) }}</option>
              <option value="30">{{ t('common.days', { days: 30 }) }}</option>
              <option value="90">{{ t('common.days', { days: 90 }) }}</option>
              <option value="365">{{ t('common.days', { days: 365 }) }}</option>
              <option value="0">{{ t('settings.retentionForever') }}</option>
            </select>
          </label>
          <label class="field" :class="{ hit: fieldHit(['通知', 'notification']) }">
            <span class="field-text">
              <span class="label">{{ t('settings.errorNotify') }}</span>
              <span class="desc">{{ t('settings.errorNotifyDesc') }}</span>
            </span>
            <ToggleSwitch :model-value="settings.notifications.onError" @change="onNotifyToggle" />
          </label>
        </div>

        <p v-if="settingsQuery && noSettingHit" class="empty-row">{{ t('settings.searchEmpty') }}</p>
      </section>

      <!-- 工具 -->
      <section v-else-if="view === 'tools'" class="inner">
        <header class="page-head">
          <div>
            <nav class="crumbs" :aria-label="t('common.breadcrumb')">
              <span class="crumb">{{ t('common.appName') }}</span>
              <span class="crumb-sep">/</span>
              <span class="crumb current">{{ t('tools.title') }}</span>
            </nav>
          </div>
        </header>

        <div class="card" id="sec-backup">
          <h2>{{ t('tools.backup') }}</h2>
          <div class="row-actions">
            <button type="button" class="sk-btn" @click="exportAll">{{ t('tools.exportBackup') }}</button>
            <button type="button" class="sk-btn" @click="triggerImport">{{ t('tools.import') }}</button>
            <button type="button" class="sk-btn" @click="purgeTrashNow">{{ t('tools.purgeTrash') }}</button>
          </div>
          <p class="note">{{ t('tools.backupNote') }}</p>
        </div>

        <div v-if="settings" class="card" id="sec-sync">
          <h2>{{ t('tools.sync') }}</h2>
          <label class="field">
            <span class="field-text">
              <span class="label">{{ t('tools.browserSync') }}</span>
              <span class="desc">{{ t('tools.browserSyncDesc') }}</span>
            </span>
            <ToggleSwitch :model-value="settings.sync.browser" @change="onBrowserSyncToggle" />
          </label>
          <label class="field">
            <span class="field-text">
              <span class="label">{{ t('tools.webdav') }}</span>
              <span class="desc">{{ t('tools.webdavDesc') }}</span>
            </span>
            <ToggleSwitch :model-value="settings.sync.webdav.enabled" @change="onWebdavToggle" />
          </label>
          <div class="webdav-grid">
            <label class="mini">
              <span>{{ t('tools.webdavUrl') }}</span>
              <input v-model="webdav.url" class="sk-input" type="text" placeholder="https://dav.example.com/skymonkey" />
            </label>
            <label class="mini">
              <span>{{ t('tools.webdavUser') }}</span>
              <input v-model="webdav.username" class="sk-input" type="text" autocomplete="off" />
            </label>
            <label class="mini">
              <span>{{ t('tools.webdavPass') }}</span>
              <input v-model="webdav.password" class="sk-input" type="password" autocomplete="new-password" />
            </label>
            <label class="mini">
              <span>{{ t('tools.webdavInterval') }}</span>
              <input v-model.number="webdav.intervalMinutes" class="sk-input" type="number" min="5" max="1440" />
            </label>
            <label class="mini checkbox">
              <input v-model="webdav.auto" type="checkbox" />
              <span>{{ t('tools.webdavAuto') }}</span>
            </label>
          </div>
          <div class="row-actions">
            <button type="button" class="sk-btn" @click="saveWebdav">{{ t('common.save') }}</button>
            <button type="button" class="sk-btn" :disabled="syncing" @click="syncNow('webdav')">{{ t('tools.syncNow') }}</button>
            <button type="button" class="sk-btn" :disabled="testing" @click="testWebdavNow">{{ t('tools.testWebdav') }}</button>
          </div>
          <p class="note">{{ t('tools.lastSync', { time: lastSyncText }) }}</p>

          <div v-if="syncReport && syncReport.conflicts.length" class="conflict">
            <strong>{{ t('tools.conflictTitle') }}</strong>
            <div v-for="item in syncReport.conflicts" :key="item.uuid" class="conflict-row">
              <span>{{ item.name }}</span>
              <span class="muted">{{ relativeTime(item.localUpdatedAt, locale) }} / {{ relativeTime(item.remoteUpdatedAt, locale) }}</span>
              <button type="button" class="sk-btn ghost small" @click="resolveConflict(item.uuid, 'local')">{{ t('tools.keepLocal') }}</button>
              <button type="button" class="sk-btn ghost small" @click="resolveConflict(item.uuid, 'remote')">{{ t('tools.keepRemote') }}</button>
            </div>
          </div>
        </div>

        <div class="card" id="sec-config">
          <h2>{{ t('tools.config') }}</h2>
          <div class="row-actions">
            <button type="button" class="sk-btn" @click="exportConfig">{{ t('tools.exportConfig') }}</button>
            <button type="button" class="sk-btn" @click="triggerConfigImport">{{ t('tools.importConfig') }}</button>
          </div>
          <p class="note">{{ t('tools.configNote') }}</p>
        </div>

        <div class="card" id="sec-logs">
          <h2>{{ t('tools.logs') }}</h2>
          <div class="row-actions">
            <select v-model="logFilter" class="sk-select">
              <option value="all">{{ t('common.all') }}</option>
              <option value="info">{{ t('log.info') }}</option>
              <option value="warn">{{ t('log.warn') }}</option>
              <option value="error">{{ t('log.error') }}</option>
            </select>
            <button type="button" class="sk-btn" @click="exportLogsNow">{{ t('tools.exportLogs') }}</button>
            <button type="button" class="sk-btn" @click="clearLogsNow">{{ t('tools.clearLogs') }}</button>
            <button type="button" class="sk-btn" @click="loadLogs">{{ t('common.retry') }}</button>
          </div>
          <p class="note">{{ t('tools.logsNote') }}</p>
          <ul class="log-list">
            <li v-for="(log, index) in visibleLogs" :key="log.id ?? index" :class="log.level">
              <span class="time">{{ new Date(log.time).toLocaleString(locale) }}</span>
              <span class="level">{{ t(`log.${log.level}`) }}</span>
              <span class="script">{{ log.scriptName || '—' }}</span>
              <span class="msg">{{ log.message }}</span>
            </li>
            <li v-if="visibleLogs.length === 0" class="muted">{{ t('tools.noLogs') }}</li>
          </ul>
        </div>

        <div class="card" id="sec-diagnose">
          <h2>{{ t('tools.diagnose') }}</h2>
          <div class="row-actions">
            <button type="button" class="sk-btn" @click="openExtensions">{{ t('tools.openExtensions') }}</button>
          </div>
          <pre v-if="syncReportText" class="report">{{ syncReportText }}</pre>
        </div>
      </section>

      <!-- 关于 -->
      <section v-else class="inner">
        <header class="page-head">
          <div>
            <nav class="crumbs" :aria-label="t('common.breadcrumb')">
              <span class="crumb">{{ t('common.appName') }}</span>
              <span class="crumb-sep">/</span>
              <span class="crumb current">{{ t('nav.about') }}</span>
            </nav>
          </div>
        </header>

        <div class="card" id="sec-about">
          <h2>{{ t('about.versionInfo') }}</h2>
          <p class="note">{{ t('about.note') }}</p>
          <dl class="caps single">
            <div><dt>{{ t('about.product') }}</dt><dd>{{ t('about.productName') }}</dd></div>
            <div><dt>{{ t('about.version') }}</dt><dd>{{ store.caps?.version ?? APP_VERSION }}</dd></div>
            <div><dt>{{ t('about.platform') }}</dt><dd>Chromium 120+</dd></div>
            <div><dt>{{ t('about.storage') }}</dt><dd>IndexedDB + chrome.storage</dd></div>
          </dl>
        </div>
      </section>
    </main>

    <input ref="importInput" type="file" accept=".js,.user.js,.json,text/javascript,application/json" class="hidden-input" @change="onImportFile" />
    <input ref="soundInput" type="file" accept="audio/*" class="hidden-input" @change="onSoundFile" />
    <input ref="configInput" type="file" accept=".json,application/json" class="hidden-input" @change="onConfigFile" />

    <EditorModal
      v-if="editor"
      :uuid="editor.uuid"
      :source="editor.source"
      :saving="saving"
      :warnings="warnings"
      @close="editor = null"
      @save="saveEditor"
    />

    <ScriptDetail
      v-if="detailUuid"
      :uuid="detailUuid"
      @close="detailUuid = null"
      @edit="openEditorFromDetail"
      @changed="onDetailChanged"
    />

    <CommandPalette v-if="paletteOpen" :scripts="allScripts" @close="paletteOpen = false" @run="onPaletteRun" />

    <transition name="toast">
      <div v-if="toast" class="toast">{{ toast }}</div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import BrandMark from '../components/BrandMark.vue'
import ToggleSwitch from '../components/ToggleSwitch.vue'
import CommandPalette from './CommandPalette.vue'
import { rpc } from '../lib/rpc'
import { useAppStore } from '../lib/store'
import { useI18n } from '../lib/i18n'
import { iconInitial, iconStyle, relativeTime, urlHosts } from '../lib/format'
import { DEFAULT_SETTINGS } from '@/shared/settings'
import { LOCALES } from '@/shared/i18n'
import { APP_VERSION } from '@/shared/constants'
import type { LogView, ScriptSummary, Settings, SyncConflict, SyncReport } from '@/shared/types'

const EditorModal = defineAsyncComponent(() => import('./EditorModal.vue'))
const ScriptDetail = defineAsyncComponent(() => import('./ScriptDetail.vue'))

type View = 'scripts' | 'settings' | 'tools' | 'about'
type ViewMode = 'list' | 'card'
type SortKey = 'name' | 'version' | 'updatedAt' | 'state'
type PaletteAction = { type: 'script' | 'command'; value: string }

const store = useAppStore()
const { t, locale } = useI18n()

const view = ref<View>('scripts')
const filter = ref<'all' | 'deleted'>('all')
const search = ref('')
const stateFilter = ref<'' | 'enabled' | 'disabled'>('')
const viewMode = ref<ViewMode>('list')
const sortKey = ref<SortKey>('updatedAt')
const sortDir = ref<'asc' | 'desc'>('desc')
const selected = ref<string[]>([])
let lastSelectedIndex = -1
const allScripts = ref<ScriptSummary[]>([])
const editor = ref<{ uuid: string | null; source: string } | null>(null)
const detailUuid = ref<string | null>(null)
const paletteOpen = ref(false)
const warnings = ref<string[]>([])
const saving = ref(false)
const toast = ref('')
const syncReport = ref<SyncReport | null>(null)
const settingsQuery = ref('')
const logs = ref<LogView[]>([])
const logFilter = ref<'all' | 'info' | 'warn' | 'error'>('all')
const syncing = ref(false)
const testing = ref(false)
const webdav = ref({
  url: '',
  username: '',
  password: '',
  auto: false,
  intervalMinutes: 30,
})
let toastTimer = 0

const importInput = ref<HTMLInputElement | null>(null)
const soundInput = ref<HTMLInputElement | null>(null)
const configInput = ref<HTMLInputElement | null>(null)

const settings = computed(() => store.settings)
const caps = computed(() => store.caps)
const density = computed(() => settings.value?.density ?? 'comfortable')
const syncReportText = computed(() => (syncReport.value ? JSON.stringify(syncReport.value, null, 2) : ''))

const aliveCount = computed(() => allScripts.value.filter((s) => !s.deletedAt).length)
const deletedCount = computed(() => allScripts.value.filter((s) => !!s.deletedAt).length)

const settingSections = [
  {
    id: 'sec-appearance',
    label: 'settings.appearance',
    keys: ['界面外观', '外观', 'appearance', '主题', 'theme', '强调', 'accent', '语言', 'locale', 'language', '浮层', 'panel'],
  },
  {
    id: 'sec-injection',
    label: 'settings.injection',
    keys: ['注入模式', '注入', 'injection', 'iframe', '沙箱', '高级', 'advanced'],
  },
  { id: 'sec-fx', label: 'settings.fx', keys: ['注入动画', '窜天猴', '动效', 'fx', '音效', 'sound', '点火', '位置', 'ignite', '重放', 'replay'] },
  { id: 'sec-data', label: 'settings.data', keys: ['其他设置', '数据', '回收站', '保留', 'data', 'retention'] },
]

const visibleSettingSections = computed(() => {
  const q = settingsQuery.value.trim().toLowerCase()
  if (!q) return settingSections
  return settingSections.filter((section) => section.keys.some((key) => key.toLowerCase().includes(q)))
})

const noSettingHit = computed(() => {
  const q = settingsQuery.value.trim().toLowerCase()
  if (!q) return false
  return !settingSections.some((section) => section.keys.some((key) => key.toLowerCase().includes(q)))
})

function stateWeight(state: string): number {
  const weights: Record<string, number> = { error: 0, running: 1, enabled: 2, disabled: 3 }
  return weights[state] ?? 4
}

function compareVersion(a: string, b: string): number {
  const pa = a.split(/[.-]/).map((x) => Number.parseInt(x, 10) || 0)
  const pb = b.split(/[.-]/).map((x) => Number.parseInt(x, 10) || 0)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? 0
    const y = pb[i] ?? 0
    if (x !== y) return x > y ? 1 : -1
  }
  return 0
}

const scripts = computed(() => {
  const keyword = search.value.trim().toLowerCase()
  const list = allScripts.value.filter((script) => {
    if (filter.value === 'deleted') {
      if (!script.deletedAt) return false
    } else {
      if (script.deletedAt) return false
      if (stateFilter.value && script.enabled !== (stateFilter.value === 'enabled')) return false
    }
    if (stateFilter.value && script.enabled !== (stateFilter.value === 'enabled')) return false
    if (!keyword) return true
    const haystack = [
      script.name,
      script.description ?? '',
      script.author ?? '',
      ...script.matches,
      ...script.tags,
    ]
    return haystack.some((item) => item.toLowerCase().includes(keyword))
  })
  const dir = sortDir.value === 'asc' ? 1 : -1
  return list.sort((a, b) => {
    let result = 0
    if (sortKey.value === 'name') result = a.name.localeCompare(b.name, locale.value)
    else if (sortKey.value === 'version') result = compareVersion(a.version, b.version)
    else if (sortKey.value === 'state') result = stateWeight(a.state) - stateWeight(b.state)
    else result = a.updatedAt - b.updatedAt
    return result * dir
  })
})

const allSelected = computed(() => scripts.value.length > 0 && scripts.value.every((s) => selected.value.includes(s.uuid)))
const visibleLogs = computed(() =>
  logFilter.value === 'all' ? logs.value : logs.value.filter((log) => log.level === logFilter.value),
)
const lastSyncText = computed(() => (syncReport.value ? new Date(syncReport.value.at).toLocaleString(locale.value) : '—'))

function showToast(text: string): void {
  toast.value = text
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toast.value = ''
  }, 2600)
}

function readLocal<T extends string>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key)
    return (value as T) || fallback
  } catch {
    return fallback
  }
}

function setViewMode(mode: ViewMode): void {
  viewMode.value = mode
  try {
    localStorage.setItem('skymonkey.dash.view', mode)
  } catch {
    /* 忽略 */
  }
}

function toggleSort(key: SortKey): void {
  if (sortKey.value === key) sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
  else {
    sortKey.value = key
    sortDir.value = key === 'name' ? 'asc' : 'desc'
  }
}

function sortMark(key: SortKey): string {
  if (sortKey.value !== key) return ''
  return sortDir.value === 'asc' ? '↑' : '↓'
}

function toggleSelect(event: MouseEvent, uuid: string, index: number): void {
  const id = uuid
  if (event.shiftKey && lastSelectedIndex >= 0) {
    const [from, to] = [lastSelectedIndex, index].sort((a, b) => a - b)
    const range = scripts.value.slice(from, to + 1).map((s) => s.uuid)
    const set = new Set(selected.value)
    for (const item of range) set.add(item)
    selected.value = [...set]
  } else if (selected.value.includes(id)) {
    selected.value = selected.value.filter((item) => item !== id)
  } else {
    selected.value = [...selected.value, id]
  }
  lastSelectedIndex = index
}

function toggleSelectAll(): void {
  if (allSelected.value) selected.value = []
  else selected.value = scripts.value.map((s) => s.uuid)
}

function clearSelection(): void {
  selected.value = []
  lastSelectedIndex = -1
}

async function loadAll(): Promise<void> {
  try {
    const result = await rpc.request<{ scripts: ScriptSummary[] }>('scripts.list', { includeDeleted: true })
    allScripts.value = result.scripts
  } catch (err) {
    showToast(err instanceof Error ? err.message : t('scripts.loadFailed'))
  }
}

function selectView(next: View): void {
  view.value = next
  // 同步地址栏：避免从弹窗带 ?view= 打开后，切换菜单再刷新又跳回原视图
  const url = new URL(location.href)
  if (next === 'scripts') url.searchParams.delete('view')
  else url.searchParams.set('view', next)
  history.replaceState(null, '', url)
  if (next !== 'scripts') {
    filter.value = 'all'
    clearSelection()
  }
  if (next === 'tools') {
    void loadLogs()
    void loadSyncStatus()
  }
}

function scrollTo(id: string): void {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function fieldHit(texts: string[]): boolean {
  const q = settingsQuery.value.trim().toLowerCase()
  if (!q) return false
  return texts.some((text) => text.toLowerCase().includes(q))
}

function sectionHit(texts: string[]): boolean {
  const q = settingsQuery.value.trim().toLowerCase()
  if (!q) return true
  return texts.some((text) => text.toLowerCase().includes(q))
}

watch(settingsQuery, async () => {
  await nextTick()
  const first = document.querySelector('.field.hit')
  first?.scrollIntoView({ behavior: 'smooth', block: 'center' })
})

async function openEditor(uuid: string): Promise<void> {
  try {
    const result = await rpc.request<{ record: { source: string } }>('scripts.detail', { uuid })
    warnings.value = []
    editor.value = { uuid, source: result.record.source }
    detailUuid.value = null
  } catch {
    showToast(t('scripts.loadFailed'))
  }
}

function openEditorFromDetail(uuid: string): void {
  detailUuid.value = null
  void openEditor(uuid)
}

function openDetail(uuid: string): void {
  detailUuid.value = uuid
}

async function onDetailChanged(): Promise<void> {
  await loadAll()
}

async function saveEditor(source: string): Promise<void> {
  if (!editor.value) return
  const isNew = !editor.value.uuid
  saving.value = true
  try {
    const result = await rpc.request<{ uuid: string; warnings: string[] }>('scripts.save', {
      uuid: editor.value.uuid,
      source,
    })
    warnings.value = result.warnings ?? []
    await loadAll()
    if (warnings.value.length === 0) {
      editor.value = null
      if (isNew) {
        showToast(t('scripts.saved'))
        return
      }
      // 保存后尝试在当前活动标签页热重载，无需刷新页面
      const hot = await rpc
        .request<{ applied: boolean }>('scripts.hotReload', { uuid: result.uuid })
        .catch(() => null)
      showToast(hot?.applied ? t('scripts.savedHot') : t('scripts.saved'))
    } else {
      showToast(t('scripts.savedWarn'))
    }
  } catch (err) {
    showToast(err instanceof Error ? err.message : t('scripts.saveFailed'))
  } finally {
    saving.value = false
  }
}

async function newScript(): Promise<void> {
  try {
    const result = await rpc.request<{ source: string }>('scripts.template', {})
    warnings.value = []
    editor.value = { uuid: null, source: result.source }
  } catch {
    showToast(t('popup.createFailed'))
  }
}

async function toggleScript(script: ScriptSummary, next: boolean): Promise<void> {
  try {
    const result = await store.setEnabled(script.uuid, next)
    await loadAll()
    if (result.reloaded && result.reloaded > 0) {
      showToast(t('popup.appliedReload'))
    } else if (result.needsReload) {
      showToast(next ? t('popup.ignitedReload') : t('popup.closedReload'))
    }
  } catch {
    await loadAll()
    showToast(t('popup.actionFailed'))
  }
}

async function removeScript(script: ScriptSummary): Promise<void> {
  if (!window.confirm(t('scripts.deleteConfirm', { name: script.name }))) return
  try {
    await rpc.request('scripts.remove', { uuid: script.uuid })
    await loadAll()
    clearSelection()
    showToast(t('scripts.trashMoved'))
  } catch {
    showToast(t('scripts.deleteFailed'))
  }
}

async function restoreScript(script: ScriptSummary): Promise<void> {
  try {
    await rpc.request('scripts.restore', { uuid: script.uuid })
    await loadAll()
    showToast(t('scripts.restored'))
  } catch {
    showToast(t('scripts.restoreFailed'))
  }
}

async function purgeScript(script: ScriptSummary): Promise<void> {
  if (!window.confirm(t('scripts.purgeConfirm', { name: script.name }))) return
  try {
    await rpc.request('scripts.purge', { uuid: script.uuid })
    await loadAll()
    showToast(t('scripts.purged'))
  } catch {
    showToast(t('scripts.deleteFailed'))
  }
}

async function batch(action: 'enable' | 'disable'): Promise<void> {
  if (selected.value.length === 0) return
  const count = selected.value.length
  try {
    await rpc.request('scripts.batch', { uuids: selected.value, action })
    await loadAll()
    clearSelection()
    showToast(`${t(action === 'enable' ? 'scripts.batchEnable' : 'scripts.batchDisable')} · ${count}`)
  } catch {
    showToast(t('popup.actionFailed'))
  }
}

async function batchTag(): Promise<void> {
  const text = window.prompt(t('scripts.tagPrompt'))
  if (!text) return
  const tags = text
    .split(/[,，]/)
    .map((item) => item.trim())
    .filter(Boolean)
  if (tags.length === 0) return
  try {
    const count = selected.value.length
    await rpc.request('scripts.batch', { uuids: selected.value, action: 'addTag', tags })
    await loadAll()
    clearSelection()
    showToast(`${t('scripts.batchTag')} · ${count}`)
  } catch {
    showToast(t('popup.actionFailed'))
  }
}

async function batchRemove(): Promise<void> {
  if (!window.confirm(t('scripts.batchDeleteConfirm', { count: selected.value.length }))) return
  try {
    const count = selected.value.length
    await rpc.request('scripts.batch', { uuids: selected.value, action: 'remove' })
    await loadAll()
    clearSelection()
    showToast(`${t('scripts.trashMoved')} · ${count}`)
  } catch {
    showToast(t('scripts.deleteFailed'))
  }
}

function triggerImport(): void {
  importInput.value?.click()
}

async function onImportFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    const text = await file.text()
    const result = await rpc.request<{ mode: string; imported?: number }>('scripts.import', {
      text,
      sourceUrl: file.name,
    })
    await loadAll()
    showToast(result.mode === 'backup' ? t('scripts.importDone', { count: result.imported ?? 0 }) : t('scripts.imported'))
  } catch (err) {
    showToast(err instanceof Error ? err.message : t('scripts.importFailed'))
  }
}

function download(filename: string, payload: unknown): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}

async function exportAll(): Promise<void> {
  try {
    const result = await rpc.request<{ filename: string; payload: unknown }>('data.export', {})
    download(result.filename, result.payload)
    showToast(t('scripts.exported'))
  } catch {
    showToast(t('scripts.exportFailed'))
  }
}

async function exportSelected(): Promise<void> {
  try {
    const result = await rpc.request<{ filename: string; payload: unknown }>('data.export', {
      uuids: selected.value,
    })
    download(result.filename.replace(/\.json$/, '-selected.json'), result.payload)
    showToast(t('scripts.exported'))
  } catch {
    showToast(t('scripts.exportFailed'))
  }
}

async function installFromUrl(): Promise<void> {
  const url = window.prompt(t('install.urlPrompt'), 'https://')
  if (!url) return
  if (!/^https?:\/\//i.test(url)) {
    showToast(t('install.urlInvalid'))
    return
  }
  try {
    await rpc.request('app.openInstall', { url })
  } catch {
    showToast(t('install.failed', { error: 'open failed' }))
  }
}

function setFx(patch: Partial<Settings['fx']>): void {
  if (!settings.value) return
  void store.patchSettings({ fx: { ...settings.value.fx, ...patch } }).catch(() => showToast(t('settings.savedFailed')))
}

function onThemeChange(event: Event): void {
  const value = (event.target as HTMLSelectElement).value as Settings['theme']
  void store.patchSettings({ theme: value }).catch(() => showToast(t('settings.savedFailed')))
}

function onAccentChange(event: Event): void {
  const value = (event.target as HTMLSelectElement).value as Settings['accent']
  void store.patchSettings({ accent: value }).catch(() => showToast(t('settings.savedFailed')))
}

function onLocaleChange(event: Event): void {
  const value = (event.target as HTMLSelectElement).value as Settings['locale']
  void store.patchSettings({ locale: value }).catch(() => showToast(t('settings.savedFailed')))
}

function onFxEnabledToggle(value: boolean): void {
  setFx({ enabled: value })
}

function onFxStyleChange(event: Event): void {
  setFx({ style: (event.target as HTMLSelectElement).value as Settings['fx']['style'] })
}

function onIgnitePositionChange(event: Event): void {
  setFx({ ignitePosition: (event.target as HTMLSelectElement).value as Settings['fx']['ignitePosition'] })
}

function onSoundChange(event: Event): void {
  const value = (event.target as HTMLSelectElement).value
  if (value === 'custom') {
    triggerSoundUpload()
    return
  }
  setFx({ sound: { kind: value as 'off' | 'builtin' } })
}

function triggerSoundUpload(): void {
  soundInput.value?.click()
}

function onSoundFile(event: Event): void {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  const reader = new FileReader()
  reader.onload = () => {
    setFx({ sound: { kind: 'custom', dataUrl: String(reader.result), name: file.name } })
    showToast(t('settings.soundUpdated'))
  }
  reader.readAsDataURL(file)
}

function onReplayToggle(value: boolean): void {
  if (!settings.value) return
  void store
    .patchSettings({ advanced: { ...settings.value.advanced, showReplayButton: value } })
    .catch(() => showToast(t('settings.savedFailed')))
}

function onPagePanelToggle(value: boolean): void {
  if (!settings.value) return
  void store.patchSettings({ pagePanel: value }).catch(() => showToast(t('settings.savedFailed')))
}

function onNotifyToggle(value: boolean): void {
  if (!settings.value) return
  void store
    .patchSettings({ notifications: { ...settings.value.notifications, onError: value } })
    .catch(() => showToast(t('settings.savedFailed')))
}

function onAdvancedToggle(value: boolean): void {
  if (value && !window.confirm(`${t('settings.advancedMode')}：${t('settings.advancedDesc')}`)) return
  if (!settings.value) return
  void store
    .patchSettings({ advanced: { ...settings.value.advanced, enabled: value } })
    .catch(() => showToast(t('settings.savedFailed')))
}

function onAllFramesToggle(value: boolean): void {
  if (!settings.value) return
  void store
    .patchSettings({ injection: { ...settings.value.injection, allFrames: value } })
    .catch(() => showToast(t('settings.savedFailed')))
}

function onInjectionModeChange(event: Event): void {
  const value = (event.target as HTMLSelectElement).value as Settings['injection']['mode']
  if (!settings.value) return
  if (!window.confirm(`${t('settings.injectionMode')}：${value}`)) return
  void store
    .patchSettings({ injection: { ...settings.value.injection, mode: value } })
    .catch(() => showToast(t('settings.savedFailed')))
}

function onRetentionChange(event: Event): void {
  const days = Number((event.target as HTMLSelectElement).value)
  if (!settings.value) return
  void store
    .patchSettings({ advanced: { ...settings.value.advanced, trashRetentionDays: days } })
    .catch(() => showToast(t('settings.savedFailed')))
}

async function resetSettingGroup(patch: Partial<Settings>): Promise<void> {
  try {
    await store.patchSettings(patch)
  } catch {
    showToast(t('settings.savedFailed'))
  }
}

function resetAppearance(): void {
  void resetSettingGroup({
    theme: DEFAULT_SETTINGS.theme,
    accent: DEFAULT_SETTINGS.accent,
    locale: DEFAULT_SETTINGS.locale,
    density: DEFAULT_SETTINGS.density,
  })
}

function resetFx(): void {
  void resetSettingGroup({ fx: DEFAULT_SETTINGS.fx })
}

function resetInjection(): void {
  void resetSettingGroup({ injection: DEFAULT_SETTINGS.injection, advanced: DEFAULT_SETTINGS.advanced })
}

function resetData(): void {
  void resetSettingGroup({ advanced: DEFAULT_SETTINGS.advanced })
}

async function resetAll(): Promise<void> {
  if (!window.confirm(t('settings.resetAllConfirm'))) return
  try {
    await rpc.request<Settings>('settings.reset', {})
    await store.load()
    showToast(t('common.reset'))
  } catch {
    showToast(t('settings.savedFailed'))
  }
}

function openExtensions(): void {
  void rpc.request('ui.openExtensions', {}).catch(() => undefined)
}

async function purgeTrashNow(): Promise<void> {
  try {
    const result = await rpc.request<{ removed: number }>('trash.purgeExpired', {})
    await loadAll()
    showToast(result.removed > 0 ? `${result.removed}` : t('scripts.emptyTrash'))
  } catch {
    showToast(t('scripts.deleteFailed'))
  }
}

function applyWebdavForm(): void {
  const wd = settings.value?.sync.webdav
  if (!wd) return
  webdav.value = {
    url: wd.url,
    username: wd.username,
    password: wd.password,
    auto: wd.auto,
    intervalMinutes: wd.intervalMinutes,
  }
}

function onBrowserSyncToggle(value: boolean): void {
  if (!settings.value) return
  void store
    .patchSettings({ sync: { ...settings.value.sync, browser: value } })
    .catch(() => showToast(t('settings.savedFailed')))
}

function onWebdavToggle(value: boolean): void {
  if (!settings.value) return
  if (value && !webdav.value.url) {
    showToast(t('tools.needUrl'))
    return
  }
  void store
    .patchSettings({
      sync: { ...settings.value.sync, webdav: { ...settings.value.sync.webdav, ...webdav.value, enabled: value } },
    })
    .catch(() => showToast(t('settings.savedFailed')))
}

async function saveWebdav(): Promise<void> {
  if (!settings.value) return
  if (!webdav.value.url) {
    showToast(t('tools.needUrl'))
    return
  }
  try {
    await store.patchSettings({
      sync: { ...settings.value.sync, webdav: { ...settings.value.sync.webdav, ...webdav.value, enabled: true } },
    })
    showToast(t('common.save'))
  } catch {
    showToast(t('settings.savedFailed'))
  }
}

async function loadSyncStatus(): Promise<void> {
  try {
    const status = await rpc.request<{ lastReport?: SyncReport }>('sync.status', {})
    if (status.lastReport) syncReport.value = status.lastReport
  } catch {
    /* 忽略 */
  }
}

async function syncNow(target: 'browser' | 'webdav' | 'all'): Promise<void> {
  syncing.value = true
  try {
    const result = await rpc.request<Record<string, SyncReport | undefined>>('sync.now', { target })
    const report = result.webdav ?? result.browser
    if (report) {
      syncReport.value = report
      if (report.ok) {
        showToast(t('tools.syncOk', { pushed: report.pushed, pulled: report.pulled }))
        if (report.conflicts.length) showToast(t('tools.syncConflict', { count: report.conflicts.length }))
      } else {
        showToast(t('tools.syncFail', { error: report.error ?? '' }))
      }
    }
    await loadAll()
  } catch (err) {
    showToast(t('tools.syncFail', { error: err instanceof Error ? err.message : String(err) }))
  } finally {
    syncing.value = false
  }
}

async function testWebdavNow(): Promise<void> {
  testing.value = true
  try {
    const result = await rpc.request<{ ok: boolean; error?: string }>('sync.testWebdav', {})
    showToast(result.ok ? t('tools.testOk') : t('tools.testFail', { error: result.error ?? '' }))
  } catch (err) {
    showToast(t('tools.testFail', { error: err instanceof Error ? err.message : String(err) }))
  } finally {
    testing.value = false
  }
}

async function resolveConflict(uuid: string, choice: 'local' | 'remote'): Promise<void> {
  try {
    await rpc.request('sync.resolve', { uuids: [uuid], choice })
    if (syncReport.value) {
      syncReport.value = {
        ...syncReport.value,
        conflicts: syncReport.value.conflicts.filter((item: SyncConflict) => item.uuid !== uuid),
      }
    }
    await loadAll()
    showToast(t('common.confirm'))
  } catch {
    showToast(t('tools.syncFail', { error: 'resolve' }))
  }
}

async function loadLogs(): Promise<void> {
  try {
    const result = await rpc.request<{ logs: LogView[] }>('logs.list', { limit: 500 })
    logs.value = result.logs
  } catch {
    logs.value = []
  }
}

async function exportLogsNow(): Promise<void> {
  try {
    const result = await rpc.request<{ filename: string; payload: unknown }>('logs.export', {})
    download(result.filename, result.payload)
    showToast(t('log.exported'))
  } catch {
    showToast(t('scripts.exportFailed'))
  }
}

async function clearLogsNow(): Promise<void> {
  if (!window.confirm(t('tools.clearLogsConfirm'))) return
  try {
    await rpc.request('logs.clear', {})
    logs.value = []
    showToast(t('log.cleared'))
  } catch {
    showToast(t('popup.actionFailed'))
  }
}

async function exportConfig(): Promise<void> {
  try {
    const result = await rpc.request<{ filename: string; payload: unknown }>('settings.export', {})
    download(result.filename, result.payload)
    showToast(t('scripts.exported'))
  } catch {
    showToast(t('scripts.exportFailed'))
  }
}

function triggerConfigImport(): void {
  configInput.value?.click()
}

async function onConfigFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    const text = await file.text()
    await rpc.request('settings.import', { text })
    await store.load()
    applyWebdavForm()
    showToast(t('scripts.imported'))
  } catch (err) {
    showToast(err instanceof Error ? err.message : t('scripts.importFailed'))
  }
}

function onPaletteRun(action: PaletteAction): void {
  paletteOpen.value = false
  if (action.type === 'script') {
    if (action.value.startsWith('edit:')) void openEditor(action.value.slice(5))
    else openDetail(action.value)
    return
  }
  switch (action.value) {
    case 'new':
      void newScript()
      break
    case 'import':
      triggerImport()
      break
    case 'export':
      void exportAll()
      break
    case 'sync':
      void syncNow('all')
      break
    case 'settings':
      selectView('settings')
      break
    case 'tools':
      selectView('tools')
      break
    default:
      break
  }
}

function onGlobalKeydown(event: KeyboardEvent): void {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    paletteOpen.value = true
    return
  }
  if (event.key === 'Escape') {
    paletteOpen.value = false
    if (detailUuid.value) detailUuid.value = null
  }
}

watch(
  () => store.settings,
  (value) => {
    if (value) applyWebdavForm()
  },
  { immediate: true },
)

onMounted(async () => {
  viewMode.value = readLocal<ViewMode>('skymonkey.dash.view', 'list')
  const params = new URLSearchParams(location.search)
  const initialView = params.get('view')
  if (initialView === 'settings' || initialView === 'tools' || initialView === 'about') {
    view.value = initialView
  }
  window.addEventListener('keydown', onGlobalKeydown)
  await Promise.all([store.load(), loadAll()])
  applyWebdavForm()
  if (view.value === 'tools') {
    await loadLogs()
    await loadSyncStatus()
  }
  const uuid = params.get('uuid')
  if (uuid) await openEditor(uuid)
  else if (params.get('new')) await newScript()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
  window.clearTimeout(toastTimer)
})
</script>

<style scoped>
.shell {
  display: grid;
  grid-template-columns: 72px 256px minmax(0, 1fr);
  height: 100vh;
  background: var(--sk-bg);
  overflow: hidden;
}

.rail {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 14px 0;
  border-right: 1px solid var(--sk-border);
  background: var(--sk-bg-2);
}

.rail-brand {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  margin-bottom: 10px;
}

.rail-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border: 1px solid transparent;
  border-radius: 12px;
  background: transparent;
  color: var(--sk-text-2);
  transition:
    background 0.12s var(--sk-ease-standard),
    color 0.12s var(--sk-ease-standard);
}

.rail-btn:hover {
  background: var(--sk-surface-2);
  color: var(--sk-text);
}

.rail-btn.active {
  background: var(--sk-surface-3);
  color: var(--sk-brand);
}

.rail-spacer {
  flex: 1;
}

.sidebar {
  padding: 24px 16px;
  border-right: 1px solid var(--sk-border);
  background: var(--sk-bg-2);
  overflow-y: auto;
}

.side-title {
  margin: 0 0 12px;
  padding: 0 8px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.6px;
  color: var(--sk-text-3);
  text-transform: uppercase;
}

.side-nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.side-nav button {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 36px;
  padding: 0 10px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--sk-text-2);
  font-size: 13px;
  text-align: left;
  transition: background 0.12s var(--sk-ease-standard);
}

.side-nav button:hover {
  background: var(--sk-surface-2);
  color: var(--sk-text);
}

.side-nav button.active {
  background: var(--sk-surface-3);
  color: var(--sk-text);
  font-weight: 500;
}

.side-nav b {
  font-size: 11px;
  font-weight: 500;
  color: var(--sk-text-3);
}

.side-hint {
  margin: 16px 8px 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--sk-text-3);
}

.content {
  position: relative;
  overflow-y: auto;
  padding: 28px 32px 64px;
}

.inner {
  max-width: 1200px;
  margin: 0 auto;
}

.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;
}

.page-head h1 {
  margin: 0 0 4px;
  font-size: 24px;
  font-weight: 600;
  letter-spacing: 0.2px;
}

.crumbs {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 4px;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: 0.2px;
  color: var(--sk-text-2);
}

.crumb.current {
  color: var(--sk-text);
}

.crumb-sep {
  color: var(--sk-text-3);
  font-weight: 400;
}

.sub {
  margin: 0;
  font-size: 13px;
  color: var(--sk-text-2);
}

.head-tools {
  display: flex;
  align-items: center;
  gap: 8px;
}

.head-tools .search {
  width: 260px;
}

.alert {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
  padding: 12px 16px;
  border-radius: var(--sk-radius-m);
  border: 1px solid rgba(255, 176, 32, 0.35);
  background: rgba(255, 176, 32, 0.08);
}

.alert strong {
  display: block;
  margin-bottom: 2px;
  font-size: 13px;
  color: var(--sk-warning);
}

.alert p {
  margin: 0;
  font-size: 12px;
  color: var(--sk-text-2);
}

.list-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;
}

.view-toggle {
  display: inline-flex;
  padding: 2px;
  border-radius: 9px;
  background: var(--sk-surface-2);
}

.view-toggle button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 26px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--sk-text-2);
}

.view-toggle button.active {
  background: var(--sk-surface-3);
  color: var(--sk-text);
}

.state-filter {
  display: inline-flex;
  flex-shrink: 0;
}

.state-filter .sk-select {
  width: 108px;
  font-size: 12px;
}

.toolbar-spacer {
  flex: 1;
}

.count {
  font-size: 12px;
  color: var(--sk-text-3);
}

.table {
  border: 1px solid var(--sk-border);
  border-radius: var(--sk-radius-l);
  background: var(--sk-surface);
  overflow: hidden;
}

.thead,
.tr {
  display: grid;
  grid-template-columns: 34px minmax(0, 1.6fr) 74px minmax(0, 1.1fr) minmax(0, 0.9fr) 96px 78px 150px;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
}

.thead {
  position: sticky;
  top: 0;
  z-index: 2;
  border-bottom: 1px solid var(--sk-border);
  background: var(--sk-bg-2);
  font-size: 12px;
  color: var(--sk-text-3);
}

.thead .sortable {
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
}

.thead .sortable:hover {
  color: var(--sk-text);
}

.thead .center {
  text-align: center;
}

.thead .right {
  text-align: right;
}

.tr {
  border-bottom: 1px solid var(--sk-border);
  cursor: pointer;
  content-visibility: auto;
  contain-intrinsic-size: auto 48px;
  transition: background 0.12s var(--sk-ease-standard);
}

.density-compact .tr {
  min-height: 36px;
  padding-top: 4px;
  padding-bottom: 4px;
}

.density-comfortable .tr {
  min-height: 48px;
}

.tr:last-child {
  border-bottom: none;
}

.tr:hover {
  background: var(--sk-surface-2);
}

.tr.selected {
  background: rgba(255, 107, 44, 0.08);
}

.tr.deleted {
  cursor: default;
  opacity: 0.8;
}

.col-check {
  display: flex;
  justify-content: center;
}

.cell-script {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.sk-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 9px;
  background: var(--sk-surface-3);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
}

.script-text {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.script-name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.script-desc {
  font-size: 12px;
  color: var(--sk-text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cell-ver,
.cell-time {
  font-size: 12px;
  color: var(--sk-text-2);
}

.cell-hosts {
  font-size: 12px;
  color: var(--sk-text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cell-state {
  display: flex;
  align-items: center;
}

.state-chip.state-on {
  color: var(--sk-success);
}

.state-chip.state-off {
  color: var(--sk-text-3);
}

.cell-tags {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  overflow: hidden;
}

.cell-actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 4px;
}

.row-switch {
  display: inline-flex;
  align-items: center;
  margin-right: 2px;
}

.sk-btn.small {
  height: 26px;
  padding: 0 8px;
  font-size: 12px;
  border-radius: 8px;
}

.danger-text {
  color: var(--sk-danger);
}

.muted {
  color: var(--sk-text-3);
}

.empty-row {
  padding: 40px 16px;
  text-align: center;
  font-size: 13px;
  color: var(--sk-text-2);
}

.empty-actions {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-top: 14px;
}

.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}

.script-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px;
  border: 1px solid var(--sk-border);
  border-radius: var(--sk-radius-l);
  background: var(--sk-surface);
  cursor: pointer;
  transition: border-color 0.12s var(--sk-ease-standard);
}

.script-card:hover {
  border-color: var(--sk-border-strong);
}

.script-card.deleted {
  opacity: 0.8;
  cursor: default;
}

.script-card header {
  display: flex;
  align-items: center;
  gap: 10px;
}

.card-title {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1;
  min-width: 0;
}

.card-desc {
  margin: 0;
  font-size: 12px;
  color: var(--sk-text-2);
  line-height: 1.5;
  min-height: 18px;
}

.card-hosts {
  margin: 0;
  font-size: 12px;
  color: var(--sk-text-3);
}

.script-card footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.card-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  min-width: 0;
}

.card-actions {
  display: flex;
  gap: 4px;
}

.card-tags {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}

.batch-bar {
  position: fixed;
  left: calc(72px + 256px);
  right: 0;
  bottom: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 12px 24px;
  border-top: 1px solid var(--sk-border);
  background: color-mix(in srgb, var(--sk-surface-2) 92%, transparent);
  backdrop-filter: blur(6px);
}

.batch-count {
  font-size: 13px;
  color: var(--sk-text-2);
}

.batch-actions {
  display: flex;
  gap: 6px;
}

.skeleton-row {
  cursor: default;
}

.skeleton-row .bar {
  height: 10px;
  border-radius: 4px;
  background: var(--sk-surface-3);
  animation: pulse 1.2s ease-in-out infinite;
}

.skeleton-row .bar.short {
  width: 40%;
}

@keyframes pulse {
  0%,
  100% {
    opacity: 0.5;
  }
  50% {
    opacity: 0.95;
  }
}

.settings-toolbar {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;
}

.card {
  margin-bottom: 16px;
  padding: 18px 20px;
  border: 1px solid var(--sk-border);
  border-radius: var(--sk-radius-l);
  background: var(--sk-surface);
}

.card h2 {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 0 0 12px;
  font-size: 15px;
  font-weight: 600;
}

.card h2 .reset {
  border: none;
  background: transparent;
  color: var(--sk-text-3);
  font-size: 12px;
  font-weight: 400;
}

.card h2 .reset:hover {
  color: var(--sk-brand);
}

.field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 0;
  border-top: 1px solid var(--sk-border);
}

.field:first-of-type {
  border-top: none;
  padding-top: 0;
}

.field.hit {
  margin: 0 -10px;
  padding-left: 10px;
  padding-right: 10px;
  background: rgba(255, 176, 32, 0.08);
  border-radius: 8px;
}

.field-text {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.field .label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}

.field .desc {
  font-size: 12px;
  color: var(--sk-text-2);
}

.field-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.webdav-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 10px;
  margin: 12px 0;
}

.mini {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--sk-text-2);
}

.mini.checkbox {
  flex-direction: row;
  align-items: center;
  gap: 8px;
}

.conflict {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: var(--sk-radius-s);
  border: 1px solid rgba(255, 176, 32, 0.35);
  background: rgba(255, 176, 32, 0.08);
  font-size: 12px;
}

.conflict strong {
  display: block;
  margin-bottom: 8px;
  color: var(--sk-warning);
}

.conflict-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 0;
}

.conflict-row > span:first-child {
  min-width: 140px;
}

.conflict-row .muted {
  flex: 1;
}

.log-list {
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
  max-height: 320px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.log-list li {
  display: grid;
  grid-template-columns: 146px 52px 120px minmax(0, 1fr);
  gap: 8px;
  padding: 5px 8px;
  border-radius: 6px;
  background: var(--sk-bg-2);
  font-size: 12px;
}

.log-list li.error .level {
  color: var(--sk-danger);
}

.log-list li.warn .level {
  color: var(--sk-warning);
}

.log-list .time,
.log-list .script {
  color: var(--sk-text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.log-list .msg {
  white-space: pre-wrap;
  word-break: break-all;
}

.note {
  margin: 12px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--sk-text-2);
}

.caps {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 10px 24px;
  margin: 0;
}

.caps.single {
  grid-template-columns: 1fr;
}

.caps div {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px dashed var(--sk-border);
}

.caps dt {
  flex: none;
  font-size: 12px;
  color: var(--sk-text-2);
  white-space: nowrap;
}

.caps dd {
  margin: 0;
  font-size: 13px;
}

.report {
  margin: 12px 0 0;
  padding: 12px;
  max-height: 240px;
  overflow: auto;
  border-radius: var(--sk-radius-s);
  border: 1px solid var(--sk-border);
  background: var(--sk-bg);
  font-family: var(--sk-font-mono);
  font-size: 12px;
  line-height: 1.6;
  color: var(--sk-text-2);
}

.hidden-input {
  display: none;
}

.toast {
  position: fixed;
  left: 50%;
  bottom: 28px;
  transform: translateX(-50%);
  z-index: 1200;
  padding: 9px 16px;
  border-radius: 999px;
  border: 1px solid var(--sk-border);
  background: var(--sk-surface-2);
  box-shadow: var(--sk-shadow-2);
  font-size: 12px;
  color: var(--sk-text);
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.18s var(--sk-ease-standard),
    transform 0.18s var(--sk-ease-standard);
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 6px);
}

@media (max-width: 1100px) {
  .shell {
    grid-template-columns: 72px minmax(0, 1fr);
  }

  .sidebar {
    display: none;
  }

  .content {
    padding: 24px 20px 56px;
  }

  .batch-bar {
    left: 72px;
  }

  .thead,
  .tr {
    grid-template-columns: 30px minmax(0, 1.6fr) 64px 88px 150px;
  }

  .thead span:nth-child(4),
  .thead span:nth-child(5),
  .thead span:nth-child(7),
  .tr .cell-hosts,
  .tr .cell-tags,
  .tr .cell-state {
    display: none;
  }
}

@media (max-width: 720px) {
  .page-head {
    flex-direction: column;
    align-items: stretch;
  }

  .head-tools {
    flex-wrap: wrap;
  }

  .head-tools .search {
    width: 100%;
  }

  .list-toolbar {
    flex-wrap: wrap;
  }
}
</style>
