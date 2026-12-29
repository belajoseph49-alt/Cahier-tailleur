import { useState, type ReactNode } from 'react';
import {
  estimateFabric,
  estimateGroup,
  MARGINS,
  SIZES,
  YARD_GARMENTS,
  yardsPerOutfit,
  type FabricWidth,
  type Size,
} from '../utils/yardage';

type Screen = 'one' | 'group' | 'table';

interface Line {
  id: number;
  garment: number;
  people: Partial<Record<Size, number>>;
}

const format = (value: number) => value.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
const WIDTHS: readonly FabricWidth[] = [150, 115];
const widthLabel = (width: FabricWidth) => (width === 115 ? '115 cm (pagne)' : '150 cm');
const marginLabel = (margin: number) => (margin === 0 ? 'Aucune' : `+${Math.round(margin * 100)} %`);

const CARD = 'rounded-2xl border border-[#e9e3d7] dark:border-[#232d28] bg-white dark:bg-[#131916]';
const DARK = 'bg-[#14382c] border-[#14382c] text-white dark:bg-[#d8b268] dark:border-[#d8b268] dark:text-[#0b0f0d]';

function Choices<T extends string | number>(props: {
  title: string;
  options: readonly T[];
  value: T;
  label: (option: T) => string;
  onChange: (option: T) => void;
}) {
  return (
    <div role="group" aria-label={props.title || 'Affichage'} className="space-y-2">
      {props.title && <p className="text-sm font-semibold">{props.title}</p>}
      <div className="flex flex-wrap gap-2">
        {props.options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === props.value}
            onClick={() => props.onChange(option)}
            className={`min-h-[44px] px-4 rounded-full border text-sm font-semibold cursor-pointer ${
              option === props.value ? DARK : CARD
            }`}
          >
            {props.label(option)}
          </button>
        ))}
      </div>
    </div>
  );
}

function Total({ caption, value, detail }: { caption: string; value: string; detail: string }) {
  return (
    <div className="rounded-3xl bg-[#14382c] text-white p-5" aria-live="polite">
      <p className="text-sm opacity-80">{caption}</p>
      <p className="font-display text-4xl font-semibold ltr-num">{value}</p>
      <p className="text-sm text-[#e3c07a]">{detail}</p>
    </div>
  );
}

function OneOutfit() {
  const [garment, setGarment] = useState(3);
  const [size, setSize] = useState<Size>('L');
  const [width, setWidth] = useState<FabricWidth>(150);
  const [quantity, setQuantity] = useState(1);
  const [margin, setMargin] = useState<number>(0);
  const result = estimateFabric(YARD_GARMENTS[garment].metres, size, width, quantity, margin);

  return (
    <div className="space-y-4">
      <Choices title="1. Vêtement" options={YARD_GARMENTS.map((_, i) => i)} value={garment}
        label={(i) => YARD_GARMENTS[i].label} onChange={setGarment} />
      <Choices title="2. Taille" options={SIZES} value={size} label={(s) => s} onChange={setSize} />
      <Choices title="3. Largeur du tissu" options={WIDTHS} value={width} label={widthLabel} onChange={setWidth} />
      <Choices title="4. Nombre de tenues" options={[1, 2, 3, 5, 10]} value={quantity} label={String} onChange={setQuantity} />
      <Choices title="5. Marge de sécurité" options={MARGINS} value={margin} label={marginLabel} onChange={setMargin} />
      <Total caption="Il faut acheter" value={`${format(result.yards)} yards`}
        detail={`${format(result.metres)} mètres · ${result.pagnes} pièce(s) de pagne de 6 yards`} />
      <p className="text-xs opacity-70">
        Estimation : vérifiez avec les mesures du client, surtout pour un tissu à motifs.
      </p>
    </div>
  );
}

function Group() {
  const [lines, setLines] = useState<readonly Line[]>([{ id: 1, garment: 3, people: {} }]);
  const [width, setWidth] = useState<FabricWidth>(115);
  const [margin, setMargin] = useState<number>(0);
  const result = estimateGroup(
    lines.map((line) => ({ metres: YARD_GARMENTS[line.garment].metres, people: line.people })),
    width,
    margin,
  );
  const update = (id: number, change: Partial<Line>) =>
    setLines((all) => all.map((line) => (line.id === id ? { ...line, ...change } : line)));

  return (
    <div className="space-y-4">
      <p className="text-sm opacity-70">Tapez combien de personnes par taille. Le total se calcule tout seul.</p>
      {lines.map((line, index) => (
        <div key={line.id} className={`${CARD} p-3 space-y-3`}>
          <select value={line.garment} aria-label="Vêtement"
            onChange={(e) => update(line.id, { garment: Number(e.target.value) })}
            className={`${CARD} w-full min-h-[44px] px-3 font-semibold`}>
            {YARD_GARMENTS.map((g, i) => <option key={g.label} value={i}>{g.label}</option>)}
          </select>
          <div className="grid grid-cols-5 gap-2">
            {SIZES.map((size) => (
              <label key={size} className="text-center text-xs font-semibold">
                {size}
                <input type="number" min={0} max={100000} inputMode="numeric" placeholder="0"
                  value={line.people[size] || ''}
                  onChange={(e) => update(line.id, {
                    people: { ...line.people, [size]: Number(e.target.value) },
                  })}
                  className={`${CARD} mt-1 w-full min-h-[44px] text-center text-base`} />
              </label>
            ))}
          </div>
          {result.lines[index].people > 0 && (
            <p className="text-sm font-semibold">
              {format(result.lines[index].people)} personne(s) : {format(result.lines[index].yards)} yards
            </p>
          )}
        </div>
      ))}
      <button type="button" className={`${CARD} w-full min-h-[48px] font-semibold cursor-pointer`}
        onClick={() => setLines((all) => [...all, { id: all.length + 1, garment: 6, people: {} }])}>
        + Ajouter un autre vêtement
      </button>
      <Choices title="Largeur du tissu" options={WIDTHS} value={width} label={widthLabel} onChange={setWidth} />
      <Choices title="Petit supplément de sécurité" options={MARGINS} value={margin}
        label={(m) => (m === 0 ? 'Aucun' : marginLabel(m))} onChange={setMargin} />
      <Total caption={`Pour ${format(result.people)} personne(s), il faut`} value={`${format(result.yards)} yards`}
        detail={`${format(result.metres)} mètres · ${format(result.pagnes)} pièces de pagne (6 yards)`} />
    </div>
  );
}

function Table() {
  return (
    <div className="space-y-5">
      {WIDTHS.map((width) => (
        <div key={width} className={`${CARD} overflow-x-auto`}>
          <table className="w-full text-sm">
            <caption className="text-start font-semibold p-3">Tissu de {width} cm</caption>
            <thead>
              <tr className="bg-[#14382c] text-white">
                <th className="text-start p-2">Vêtement</th>
                {SIZES.map((size) => <th key={size} className="p-2">{size}</th>)}
              </tr>
            </thead>
            <tbody>
              {YARD_GARMENTS.map((g) => (
                <tr key={g.label} className="border-t border-[#e9e3d7] dark:border-[#232d28]">
                  <th scope="row" className="text-start font-medium p-2">{g.label}</th>
                  {SIZES.map((size) => (
                    <td key={size} className="text-center p-2 ltr-num">
                      {format(yardsPerOutfit(g.metres, size, width, 0))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}

const SCREENS: Record<Screen, { label: string; view: () => ReactNode }> = {
  one: { label: 'Une tenue', view: () => <OneOutfit /> },
  group: { label: '👥 Plusieurs personnes', view: () => <Group /> },
  table: { label: '📋 Tableau des yards', view: () => <Table /> },
};

export function YardageView() {
  const [screen, setScreen] = useState<Screen>('one');
  return (
    <div className="space-y-4">
      <h2 className="font-display text-xl font-semibold">Combien de tissu ?</h2>
      <Choices title="" options={Object.keys(SCREENS) as Screen[]} value={screen}
        label={(key) => SCREENS[key].label} onChange={setScreen} />
      {SCREENS[screen].view()}
    </div>
  );
}
