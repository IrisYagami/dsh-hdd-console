/**
 * 纯函数层：不碰 React、不碰 DOM。
 *
 * 真实形状来自 M0 探针（2026-12-02，桌面 profile）：
 *   workspaces: { items:[{workspaceId,path,title,sessionIds,createdAt,updatedAt}],
 *                 archivedSessionIds, pinnedSessionIds, state, phase, error }
 *   sessions:   { ids:[...], byId:{ [id]:{id,displayTitle,running,retainedBy,blank,updatedAt,
 *                 formatStatus,projectionValues,title,cwd} }, projectionsBySession }
 *
 * 「当前会话」不在快照里：retainedBy.mainView > 0 的那一条就是。
 * 工作区内会话顺序以 sessionIds 为准（宿主自己的排序），不重排。
 */

export function workspaceItems(snapshot) {
  return snapshot && Array.isArray(snapshot.items) ? snapshot.items : []
}

export function sessionMap(snapshot) {
  return snapshot && snapshot.byId && typeof snapshot.byId === 'object' ? snapshot.byId : {}
}

export function activeSessionId(snapshot) {
  if (!snapshot) return null
  if (snapshot.activeSessionId || snapshot.activeId) return snapshot.activeSessionId ?? snapshot.activeId
  const map = sessionMap(snapshot)
  for (const id of snapshot.ids || []) {
    const row = map[id]
    if (row && row.retainedBy && Number(row.retainedBy.mainView) > 0) return id
  }
  return null
}

export function sessionRow(session, activeId = null) {
  return {
    id: session.id,
    title: session.displayTitle || session.title || '未命名会话',
    running: !!session.running,
    active: activeId != null && session.id === activeId,
    updatedAt: Number(session.updatedAt) || 0,
  }
}

/** 工作区 → 会话；archived 默认排除；不属于任何工作区的进入 loose。 */
export function groupSessions(workspacesSnapshot, sessionsSnapshot) {
  const map = sessionMap(sessionsSnapshot)
  const archived = new Set((workspacesSnapshot && workspacesSnapshot.archivedSessionIds) || [])
  const activeId = activeSessionId(sessionsSnapshot)
  const used = new Set()
  const groups = workspaceItems(workspacesSnapshot).map((workspace) => {
    const rows = (Array.isArray(workspace.sessionIds) ? workspace.sessionIds : [])
      .map((id) => map[id])
      .filter((session) => session && !archived.has(session.id))
    for (const row of rows) used.add(row.id)
    return {
      id: workspace.workspaceId,
      title: workspace.title || workspace.path || String(workspace.workspaceId),
      path: workspace.path || '',
      updatedAt: Number(workspace.updatedAt) || 0,
      sessions: rows.map((row) => sessionRow(row, activeId)),
    }
  })
  const loose = Object.values(map)
    .filter((session) => session && !used.has(session.id) && !archived.has(session.id))
    .map((session) => sessionRow(session, activeId))
  return { groups, loose, activeId }
}

/** 本地搜索：标题/工作区名/路径的包含匹配，大小写不敏感。 */
export function filterGroups(groups, query) {
  const needle = String(query || '').trim().toLowerCase()
  if (!needle) return groups
  return groups
    .map((group) => {
      const titleHit = String(group.title).toLowerCase().includes(needle) || String(group.path).toLowerCase().includes(needle)
      const sessions = titleHit
        ? group.sessions
        : group.sessions.filter((session) => String(session.title).toLowerCase().includes(needle))
      return sessions.length || titleHit ? { ...group, sessions } : null
    })
    .filter(Boolean)
}

const RINGS = ['#6ea8ff', '#4fd6c8', '#8fcf5e']
export function ringFor(index, isActiveWorkspace = false) {
  if (isActiveWorkspace) return '#ff5a3c'
  return RINGS[Math.abs(index) % RINGS.length]
}
