# predikce_vosku

Webová aplikace pro výběr skluzného vosku **Swix TS (Top Speed, bez fluoru)** podle aktuálních
podmínek na trati. Doporučení počítá Bayesovská síť vytvořená v programu **Hugin**. Výsledek je
tedy stejný, jako kdybyste zadali podmínky přímo v Huginu.

## Přínos aplikace

- **Rychlé a podložené doporučení vosku.** Uživatel vybere počasí, teplotu sněhu, vlhkost
  vzduchu a typ sněhu a hned uvidí, který vosk řady TS (TS5, TS6, TS7, TS8, TS10) se nejlépe hodí
  a v jaké formě (prášek TSP, tuhý TSB nebo tekutý TSL).
- **Pravděpodobnosti místo jedné odpovědi.** U každého vosku je vidět, nakolik se hodí. Je tak
  poznat, kdy je volba jasná a kdy je dobré mít připravený i sousední vosk.
- **Funguje i s neúplnými údaji.** Podmínky, které neznáte, stačí nevyplnit. Síť pak počítá
  s jejich pravděpodobným rozložením.
- **Hugin bez Huginu.** Model z Huginu (`.net`) běží ve webovém prohlížeči a uživatel nepotřebuje
  licenci ani znalost Huginu. Síť se dá v Huginu dál upravovat. Po nahrání nového souboru do
  aplikace se změny projeví bez úprav kódu.
- **Aplikace zároveň učí.** U každého filtru i u každého vosku je vysvětlivka (teplotní rozsah,
  použití, forma vosku) podle informací od výrobce:
  [Swix – fluorine-free ski waxing](https://swixsport.com/eu/article/wax/fluorine-free-ski-waxing-swix).

## Požadavky

- [Node.js](https://nodejs.org/) verze 20 nebo novější (aplikace je ověřená na verzi 24)
- npm (instaluje se spolu s Node.js)

## Postup spuštění

Všechny příkazy spouštějte ve složce **`predikce_vosku`**, ne v nadřazené složce `React3` ani ve
složce `frontend`. Jinak npm skončí chybou `Missing script`.

```
cd E:\C-project\React3\predikce_vosku
```

### 1. Instalace závislostí (jednorázově)

```
npm run install:all
```

### 2a. Vývojový režim

```
npm run dev
```

Tento příkaz spustí backend i frontend najednou:

- backend (API): http://localhost:3001
- frontend: **http://localhost:5173** (tuto adresu otevřete v prohlížeči)

Změny v kódu se projeví automaticky. Pokud byste spustili `npm run dev` jen ve složce
`frontend`, backend nepoběží a v konzoli se objeví chyba `ECONNREFUSED`.

### 2b. Produkční režim (nasazení)

```
npm run build
npm start
```

`npm run build` nainstaluje závislosti a sestaví frontend do `frontend/dist`. `npm start` spustí
backend, který kromě API zobrazuje i sestavený frontend. Celá aplikace pak běží na jednom portu:
**http://localhost:3001**.

Nastavení pro hostingovou službu:

| nastavení       | hodnota          |
|-----------------|------------------|
| kořenová složka | `predikce_vosku` |
| build příkaz    | `npm run build`  |
| start příkaz    | `npm start`      |
| port            | proměnná `PORT` (výchozí 3001) |

### Testy

```
npm test
```

Testy ověřují načítání sítě z Huginu a výpočet pravděpodobností.

## Struktura projektu

```
predikce_vosku/
├─ backend/                      Node.js + Express API
│  ├─ data/predikce_vosku.net    Bayesovská síť z Huginu (lze otevřít a upravit v Huginu)
│  ├─ data/vosky.json            popisy vosků TS a forem TSP / TSB / TSL
│  ├─ scripts/generate-net.js    generátor sítě (npm run generate-net --prefix backend)
│  ├─ src/                       načítání .net souborů, výpočet pravděpodobností, server
│  └─ test/                      testy
└─ frontend/                     React + Vite (uživatelské rozhraní)
```

## Vlastní síť z Huginu

Každý soubor `.net` nebo `.txt` ve složce `backend/data/` se po restartu backendu načte jako
samostatná síť. Pokud je sítí víc, aplikace nabídne jejich výběr.

- Doporučení vosku se zobrazí, pokud síť obsahuje uzel `Vosk` se stavy `5`, `6`, `7`, `8`, `10`
  (základní čísla řady TS). Uzel pro formu vosku se jmenuje `Forma`. Názvy obou uzlů lze změnit
  v souboru `vosky.json` (klíče `waxNode` a `formNode`).
- Popisy uzlů (`HR_Desc`) a stavů (`HR_State_N`) zadané v Huginu se ve filtrech zobrazí jako
  vysvětlivky.
