import test from 'node:test'
import assert from 'node:assert/strict'
import { workspaceItems, sessionMap, activeSessionId, groupSessions, filterGroups, ringFor } from '../src/model.js'

// 真实形状（M0 探针）：工作区带 sessionIds，会话在 byId 里，active 看 retainedBy.mainView。
const workspaces = {
  items: [
    { workspaceId: 'w1', title: '美术设计学习', path: '/p/art', sessionIds: ['s1', 's2'], updatedAt: 30 },
    { workspaceId: 'w2', title: 'Projects', path: '/p', sessionIds: ['s3'], updatedAt: 20 },
  ],
  archivedSessionIds: ['s9'],
  pinnedSessionIds: ['s1'],
}
const sessions = {
  ids: ['s1', 's2', 's3', 's4', 's9'],
  byId: {
    s1: { id: 's1', displayTitle: 'H.D.D 皮肤', retainedBy: { mainView: 1 }, updatedAt: 30 },
    s2: { id: 's2', title: '旧会话', retainedBy: { mainView: 0 }, updatedAt: 10 },
    s3: { id: 's3', displayTitle: '其他', retainedBy: { mainView: 0 }, updatedAt: 20, running: true },
    s4: { id: 's4', displayTitle: '未分组', retainedBy: { mainView: 0 }, updatedAt: 40 },
    s9: { id: 's9', displayTitle: '已归档', retainedBy: { mainView: 0 }, updatedAt: 5 },
  },
}

test('workspaceItems / sessionMap 只认真实字段', () => {
  assert.equal(workspaceItems(workspaces).length, 2)
  assert.equal(workspaceItems(null).length, 0)
  assert.equal(Object.keys(sessionMap(sessions)).length, 5)
  assert.equal(sessionMap(null) && Object.keys(sessionMap(null)).length, 0)
})

test('activeSessionId 由 retainedBy.mainView 决定', () => {
  assert.equal(activeSessionId(sessions), 's1')
  assert.equal(activeSessionId(null), null)
})

test('groupSessions 按 sessionIds 顺序、排除归档、收集 loose', () => {
  const { groups, loose, activeId } = groupSessions(workspaces, sessions)
  assert.equal(activeId, 's1')
  assert.deepEqual(groups.map((g) => g.id), ['w1', 'w2'])
  assert.deepEqual(groups[0].sessions.map((s) => s.id), ['s1', 's2'])
  assert.equal(groups[0].sessions[0].active, true)
  assert.equal(groups[0].sessions[0].title, 'H.D.D 皮肤')
  assert.equal(groups[1].sessions[0].running, true)
  assert.deepEqual(loose.map((s) => s.id), ['s4'])
})

test('filterGroups 命中工作区名保留整组，只命中会话时保留命中行', () => {
  const { groups } = groupSessions(workspaces, sessions)
  const byWorkspace = filterGroups(groups, '美术')
  assert.equal(byWorkspace.length, 1)
  assert.equal(byWorkspace[0].sessions.length, 2)
  const bySession = filterGroups(groups, '其他')
  assert.equal(bySession.length, 1)
  assert.deepEqual(bySession[0].sessions.map((s) => s.id), ['s3'])
  assert.equal(filterGroups(groups, '   ').length, 2)
})

test('ringFor：当前工作区红，其余蓝/青/绿轮换', () => {
  assert.equal(ringFor(0), '#6ea8ff')
  assert.equal(ringFor(1), '#4fd6c8')
  assert.equal(ringFor(2), '#8fcf5e')
  assert.equal(ringFor(3), '#6ea8ff')
  assert.equal(ringFor(1, true), '#ff5a3c')
})
