import { CSV_BASE } from '../lib/config';

/** Předpisy a formuláře Českého svazu vzpírání (odkazy na vzpirani.cz). Názvy dokumentů jsou česky. */
export type DocLink = { title: string; sub?: string; url: string; pdf?: boolean };

const file = (oid: number) => `${CSV_BASE}/file.php?nid=21406&oid=${oid}`;

export const DOC_GROUPS: { key: 'rules' | 'antidoping' | 'forms'; docs: DocLink[] }[] = [
  {
    key: 'rules',
    docs: [
      { title: 'Soutěžní řád', sub: 'Pravidla soutěží, kategorie, nominace', url: file(14090152), pdf: true },
      { title: 'Disciplinární řád', url: file(14090154), pdf: true },
      { title: 'Přestupní řád', sub: 'Příloha č. 2 soutěžního řádu', url: file(13738814), pdf: true },
      { title: 'Technická minima', sub: 'Příloha č. 3 soutěžního řádu', url: file(12008201), pdf: true },
      { title: 'Směrnice rozhodčích', url: file(12008218), pdf: true },
      { title: 'Stanovy ČSV', url: file(12045950), pdf: true },
      { title: 'Sazby příspěvků a poplatků 2026', url: file(11721800), pdf: true },
      { title: 'Zásady bezpečného prostředí v ČSV', url: file(12008224), pdf: true },
    ],
  },
  {
    key: 'antidoping',
    docs: [
      { title: 'Antidopingová pravidla', url: `${CSV_BASE}/antidopingova-pravidla` },
      { title: 'Vzdělávací program ADEL', sub: 'Online kurz pro sportovce', url: `${CSV_BASE}/vzdelavaci-program-pro-sportovce-na-platforme-adel` },
    ],
  },
  {
    key: 'forms',
    docs: [
      { title: 'Přestupy a hostování', url: `${CSV_BASE}/formulare?action=detail&id=14` },
      { title: 'Přestupní lístek', url: `${CSV_BASE}/formulare?action=detail&id=3` },
      { title: 'Formulář pro vydání sportovního průkazu', url: `${CSV_BASE}/formulare?action=detail&id=12` },
      { title: 'Oznamování zahraničních startů', url: `${CSV_BASE}/formulare?action=detail&id=18` },
      { title: 'Čestné prohlášení', url: `${CSV_BASE}/formulare?action=detail&id=11` },
      { title: 'Přihláška oddílu za člena ČSV', url: `${CSV_BASE}/formulare?action=detail&id=13` },
    ],
  },
];

export const DOCS_ALL_URL = `${CSV_BASE}/predpisy`;
export const FORMS_ALL_URL = `${CSV_BASE}/formulare`;
