"use client";

import { useLang } from "@/lib/i18n";

export default function PraxisModal() {
  const { t } = useLang();
  const m = t.home.praxisModal;

  return (
    <details>
      <summary>{t.home.praxisTriggerLabel}</summary>
      <h2>{m.title}</h2>
      <p>{m.intro}</p>
      <h3>{m.aristotleTitle}</h3>
      <ul><li>{m.aristotleTheoria}</li><li>{m.aristotlePoiesis}</li><li>{m.aristotlePraxis}</li></ul>
      <h3>{m.engineeringTitle}</h3>
      <ul><li>{m.engineeringTheoria}</li><li>{m.engineeringPoiesis}</li><li>{m.engineeringPraxis}</li></ul>
      <p>{m.moneyLineLead} <strong>{m.moneyLine}</strong> {m.moneyLineTail}</p>
      <p>{m.attribution}</p>
    </details>
  );
}
