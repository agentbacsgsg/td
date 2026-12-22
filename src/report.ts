import type { DefenderReport, RunReport } from './stats'
import './report.css'

type Figure = [label: string, value: string]

// Large values drop their decimals so they stay on one line on a phone.
function amount(value: number, digits = 1) {
  return value.toLocaleString('en-US', { maximumFractionDigits: value < 1000 ? digits : 0 })
}

function seconds(value: number) {
  return amount(value) + 's'
}

function pixels(value: number) {
  return amount(value) + ' px'
}

function element(tag: string, className = '', text = '') {
  const node = document.createElement(tag)
  node.className = className
  node.textContent = text
  return node
}

function figureList(className: string, figures: Figure[]) {
  const list = element('dl', className)
  for (const [label, value] of figures) {
    const pair = element('div')
    pair.append(element('dt', '', label), element('dd', '', value))
    list.append(pair)
  }
  return list
}

function totals(report: RunReport): Figure[] {
  return [
    ['Damage', amount(report.damage)],
    ['Kills', amount(report.kills)],
    ['Enemies leaked', amount(report.leaks)],
    ['Lives lost', amount(report.livesLost)],
    ['Gold spent', amount(report.spent)],
    ['Gold refunded', amount(report.refunded)],
    ['Enemy slow time', seconds(report.slowSeconds)],
    ['Pulled back', pixels(report.pulledDistance)],
  ]
}

function figures(d: DefenderReport): Figure[] {
  return [
    ['Damage', amount(d.damage)],
    ['Kills', amount(d.kills)],
    ['Damage per second', amount(d.effectiveDps, 2)],
    ['Damage per gold', amount(d.damagePerGold, 2)],
    ['Gold spent', amount(d.spent)],
    ['Gold refunded', amount(d.refunded)],
    ['Time in combat', seconds(d.combatSeconds)],
    ['Enemy slow time', seconds(d.slowSeconds)],
    ['Pulled back', pixels(d.pulledDistance)],
  ]
}

// Copies are numbered in deployment order, which the damage sorting does not keep.
function displayNames(defenders: DefenderReport[]) {
  const names = new Map<number, string>()
  const deployed = [...defenders].sort((a, b) => a.id - b.id)
  for (const d of deployed) {
    const copies = deployed.filter((other) => other.unitId === d.unitId)
    const suffix = copies.length > 1 ? ' (copy ' + (copies.indexOf(d) + 1) + ')' : ''
    names.set(d.id, d.name + suffix)
  }
  return names
}

function entry(d: DefenderReport, name: string) {
  const item = element('li', d.sold ? 'report-entry report-sold' : 'report-entry')
  const heading = element('h4')
  heading.append(
    element('span', 'report-name', name),
    ' ',
    element('span', 'report-level', 'Level ' + d.level),
  )
  if (d.sold) heading.append(' ', element('span', 'report-tag', 'Sold'))
  item.append(heading, figureList('report-figures', figures(d)))
  return item
}

function defenderList(defenders: DefenderReport[]) {
  if (!defenders.length) return element('div', 'report-empty', 'No defenders were deployed.')
  const names = displayNames(defenders)
  const list = element('ol', 'report-defenders')
  list.append(...defenders.map((d) => entry(d, names.get(d.id)!)))
  return list
}

export function renderReport(root: HTMLElement, report: RunReport) {
  root.classList.add('run-report')
  root.replaceChildren(
    element('h2', '', 'Run report'),
    figureList('report-totals', totals(report)),
    element('h3', '', report.defenders.length ? 'Defenders, most damage first' : 'Defenders'),
    defenderList(report.defenders),
  )
}
