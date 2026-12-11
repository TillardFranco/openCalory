'use client';

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle, ArrowDownLeft, ArrowUpRight, Check, CheckCircle2, Clock, Copy, Globe, RefreshCw, Smartphone,
} from 'lucide-react';
import { db } from '@/lib/db/opencalory-db';
import { getTodayIsoDate } from '@/stores/logger-store';
import { KG_TO_LB } from '@/lib/nutrition/unit-conversion';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { triggerHaptic } from '@/lib/motion';

type ShortcutDirection = 'export' | 'import';
type CopyField =
  | 'export-url'
  | 'export-header'
  | 'export-steps'
  | 'import-url'
  | 'import-header'
  | 'import-body'
  | 'import-steps';

const DIRECTION_TAB_OPTIONS = [
  { value: 'export' as const, id: 'apple-health-tab-export', label: "Exportar a Salud de Apple", icon: ArrowUpRight },
  { value: 'import' as const, id: 'apple-health-tab-import', label: "Importar desde Salud de Apple", icon: ArrowDownLeft },
] as const;

const DEFAULT_ORIGIN = 'https://your-opencalory.vercel.app';
const noopSubscribe = () => () => {};
const getClientOrigin = () => (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : DEFAULT_ORIGIN);
const detectBrowserTimeZone = () => {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (typeof tz === 'string' && tz.trim().length > 0) return tz.trim();
  } catch {}
  return 'UTC';
};

const C = ({ children }: { children: React.ReactNode }) => <code className="font-mono text-[10px]">{children}</code>;
const B = ({ children }: { children: React.ReactNode }) => <strong className="text-foreground font-medium">{children}</strong>;

function CopySnippetButton({
  copied, label, copiedLabel = "Copiado", onClick,
}: {
  copied: boolean;
  label: string;
  copiedLabel?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="touch-target tactile-press inline-flex items-center gap-1 text-[11px] font-semibold text-foreground hover:opacity-80"
    >
      {copied ? (
        <><Check className="w-3 h-3 text-[var(--macro-carbs)]" aria-hidden="true" /><span>{copiedLabel}</span></>
      ) : (
        <><Copy className="w-3 h-3" aria-hidden="true" /><span>{label}</span></>
      )}
    </button>
  );
}

export function AppleHealthShortcutCard() {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [connected, setConnected] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [direction, setDirection] = useState<ShortcutDirection>('export');
  const [copiedField, setCopiedField] = useState<CopyField | null>(null);
  const origin = useSyncExternalStore(noopSubscribe, getClientOrigin, () => DEFAULT_ORIGIN);
  const timeZone = useSyncExternalStore(noopSubscribe, detectBrowserTimeZone, () => 'UTC');
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (copyTimerRef.current) clearTimeout(copyTimerRef.current); }, []);

  const exportEndpointUrl = `${origin}/api/weight/latest?tz=${timeZone}`;
  const importEndpointUrl = `${origin}/api/weight/import`;
  const authHeaderSnippet = 'Authorization: Bearer YOUR_SHORTCUT_API_KEY';
  const importHeadersSnippet = `${authHeaderSnippet}\nContent-Type: application/json`;

  const latestManualEntry = useLiveQuery(async () => {
    const all = await db.weightLogs.toArray();
    if (all.length === 0) return null;
    all.sort((a, b) =>
      a.date !== b.date
        ? b.date.localeCompare(a.date)
        : a.recordedAt !== b.recordedAt
          ? b.recordedAt.localeCompare(a.recordedAt)
          : b.createdAt - a.createdAt
    );
    return all.find((entry) => entry.source !== 'apple_health') ?? all[0] ?? null;
  }, []);

  const checkShortcutStatus = useCallback(async () => {
    setIsChecking(true);
    try {
      const res = await fetch('/api/weight/status', { method: 'GET', headers: { 'Cache-Control': 'no-cache' } });
      if (res.ok) {
        const data = (await res.json()) as { configured?: boolean; connected?: boolean; lastSyncedAt?: string | null };
        setConfigured(Boolean(data.configured));
        setConnected(Boolean(data.connected));
        setLastSyncedAt(data.lastSyncedAt ?? null);
      } else {
        setConfigured(false);
        setConnected(false);
        setLastSyncedAt(null);
      }
    } catch {
      setConfigured(false);
      setConnected(false);
      setLastSyncedAt(null);
    } finally {
      setIsChecking(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void checkShortcutStatus(), 0);
    return () => clearTimeout(timer);
  }, [checkShortcutStatus]);

  const handleCopy = useCallback(async (field: CopyField, text: string) => {
    triggerHaptic(8);
    try { await navigator.clipboard?.writeText(text); } catch {}
    setCopiedField(field);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 1800);
  }, []);

  const fallbackDate = getTodayIsoDate();
  const previewPayload = latestManualEntry
    ? {
        id: latestManualEntry.id,
        date: latestManualEntry.date,
        weight_kg: Number(latestManualEntry.weightKg.toFixed(2)),
        weight_lb: Number((latestManualEntry.weightKg * KG_TO_LB).toFixed(2)),
        recorded_at: latestManualEntry.recordedAt,
      }
    : {
        id: 'w_example_01',
        date: fallbackDate,
        weight_kg: 76.5,
        weight_lb: 168.65,
        recorded_at: `${fallbackDate}T08:00:00.000Z`,
      };
  const importBodySnippet = JSON.stringify({ weight_kg: previewPayload.weight_kg, tz: timeZone }, null, 2);

  const exportStepsText = [
    `1. Get Contents of URL: Call GET ${exportEndpointUrl} with header ${authHeaderSnippet}.`,
    `2. Get Dictionary Value & Validate:\n   - Get Value for "id" in Contents of URL.\n   - Get Value for "weight_kg" in Contents of URL.\n   - If "weight_kg" (Dictionary Value) is less than or equal to 0 -> Stop this shortcut. (Also verify "id" has a value if no entry exists today.)\n   - End If`,
    `3. Parse Date & Check Deduplication File:\n   - Get Value for "recorded_at" in Contents of URL.\n   - Get dates from "recorded_at" (Dictionary Value).\n   - Get file from Shortcuts at path "opencalory-last-weight-id.txt" (with Error If Not Found turned off).`,
    `4. Log Health Sample & Save ID:\n   - If File is not "id" (Dictionary Value):\n     - Log Health Sample: Type = Weight, Value = "weight_kg" (Dictionary Value) kg, Date = Dates.\n     - Text: Set to "id" (Dictionary Value).\n     - Save Text to Shortcuts (path: "opencalory-last-weight-id.txt", with Overwrite If File Already Exists turned on).\n   - End If`,
    `5. Automate Daily Sync: Open the Automation tab in Shortcuts -> tap + -> Time of Day -> set your preferred daily sync time (e.g., 11:30 PM), select Daily and Run Immediately -> tap Next and choose your shortcut (Run Shortcut -> select the shortcut you built).`,
  ].join('\n\n');

  const importStepsText = [
    `1. Find Health Samples: Type = Weight, Filter = Start Date is in the last 1 day, Sort by = Start Date, Order = Latest First, Limit = 1.`,
    `2. Validate Sample:\n   - If Health Samples does not have any value -> Stop this shortcut.\n   - Get Value (in kg or lb) and Start Date from Health Samples.`,
    `3. Get Contents of URL:\n   - URL: ${importEndpointUrl}\n   - Method: POST\n   - Headers: ${authHeaderSnippet} and Content-Type: application/json\n   - Request Body (JSON): {"weight_kg": <Value>, "tz": "${timeZone}", "recorded_at": <Start Date ISO-8601>} (or use "weight_lb" if your Health sample is in pounds).`,
    `4. Automate Daily Sync: Open the Automation tab in Shortcuts -> tap + -> Time of Day -> select Daily and Run Immediately -> run this shortcut. Re-running on the same day safely updates your Apple Health entry without looping back to Export.`,
  ].join('\n\n');

  return (
    <section aria-label="Atajo de iOS para Salud de Apple" className="bg-card border border-border/50 rounded-2xl p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="w-9 h-9 rounded-2xl bg-[var(--macro-fiber)]/15 flex items-center justify-center text-[var(--macro-fiber)] shrink-0">
            <Smartphone className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-foreground tracking-tight">Atajo de iOS para Salud de Apple</h2>
            <p className="text-xs text-muted-foreground">Sincronizá los registros de peso en ambas direcciones con Atajos de iOS.</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void checkShortcutStatus()}
          disabled={isChecking}
          aria-label="Actualizar el estado de la API del atajo"
          className="touch-target tactile-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-surface-sub text-foreground hover:bg-surface-elevated disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{isChecking ? 'Checking...' : "Verificar estado"}</span>
        </button>
      </div>

      <details className="group rounded-xl bg-surface-sub/60 border border-border/50 p-3 space-y-3 text-xs">
        <summary className="cursor-pointer select-none list-none flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-foreground">Guía de configuración y detalles de la API</span>
            {configured === true && connected ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--macro-carbs)]">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /><span>Conectado</span>
              </span>
            ) : configured === true ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /><span>Falta configurar el atajo</span>
              </span>
            ) : configured === false ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--neutral-over)]">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /><span>Sin configurar</span>
              </span>
            ) : (
              <span className="text-[11px] text-muted-foreground">Verificando…</span>
            )}
          </div>
          <span className="text-[10px] text-muted-foreground group-open:hidden shrink-0">Show</span>
          <span className="text-[10px] text-muted-foreground hidden group-open:inline shrink-0">Hide</span>
        </summary>

        <div className="bg-surface-sub rounded-xl p-3 space-y-2 text-xs mt-2.5">
          {configured === false && (
            <p className="text-[11px] text-[var(--neutral-over)]">
              Set <C>SHORTCUT_API_KEY</C> entre las variables de entorno del servidor para habilitar estas rutas.
            </p>
          )}
          {configured === true && !connected && (
            <p className="text-[11px] text-muted-foreground">
              La clave de la API está lista. Creá y ejecutá el atajo una vez para marcar la integración como <B>Conectado</B>.
            </p>
          )}
          {configured === true && connected && lastSyncedAt && (
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Última sincronización del atajo</span>
              <span className="font-mono text-[10px] text-foreground tabular-nums">{new Date(lastSyncedAt).toLocaleString()}</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Zona horaria detectada</span>
            </span>
            <span className="font-mono text-[10px] text-foreground">{timeZone}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <SegmentedControl
            role="tablist"
            ariaLabel="Dirección del atajo de Salud de Apple"
            options={DIRECTION_TAB_OPTIONS}
            value={direction}
            onChange={(next) => { triggerHaptic(6); setDirection(next); }}
            className="w-full sm:w-auto p-1 bg-surface-sub"
            buttonClassName="flex-1 sm:flex-initial px-3 py-1.5 text-[11px]"
          />
        </div>

        {direction === 'export' ? (
          <div role="tabpanel" id="apple-health-panel-export" aria-labelledby="apple-health-tab-export" className="space-y-3">
            <div className="bg-surface-sub rounded-xl p-3 space-y-3 text-xs">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-card border border-border font-mono text-[10px] font-semibold text-foreground">GET</span>
                    <span className="text-[11px] text-muted-foreground">URL de exportación</span>
                  </div>
                  <CopySnippetButton copied={copiedField === 'export-url'} label="Copiar URL" onClick={() => void handleCopy('export-url', exportEndpointUrl)} />
                </div>
                <div className="font-mono text-[11px] text-foreground bg-card border border-border rounded-lg px-2.5 py-1.5 break-all">{exportEndpointUrl}</div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Devuelve el peso registrado manualmente para hoy. Omite registros anteriores e importados desde Salud de Apple para evitar duplicados. Si hoy no hay un registro, devuelve <C>200 OK</C> con <C>&quot;id&quot;: null</C> so <em>If id has any value</em> cleanly skips logging.
                </p>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-muted-foreground">Encabezado de la solicitud</span>
                  <CopySnippetButton copied={copiedField === 'export-header'} label="Copiar encabezado" onClick={() => void handleCopy('export-header', authHeaderSnippet)} />
                </div>
                <div className="font-mono text-[11px] text-foreground bg-card border border-border rounded-lg px-2.5 py-1.5 break-all">{authHeaderSnippet}</div>
              </div>
            </div>

            <div className="bg-surface-sub rounded-xl p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-foreground">
                  {latestManualEntry ? "Último registro de peso en JSON" : "Ejemplo de respuesta JSON"}
                </span>
                <span className="text-muted-foreground tabular-nums">
                  {previewPayload.weight_kg} kg &middot; {previewPayload.weight_lb} lb
                </span>
              </div>
              <pre className="font-mono text-[11px] tabular-nums text-foreground bg-card border border-border rounded-lg p-2.5 overflow-x-auto leading-relaxed">
                {JSON.stringify(previewPayload, null, 2)}
              </pre>
            </div>

            <div className="bg-surface-sub rounded-xl p-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">Automatización personal en iOS en cinco pasos</span>
                <CopySnippetButton copied={copiedField === 'export-steps'} label="Copiar pasos" copiedLabel="Guía copiada" onClick={() => void handleCopy('export-steps', exportStepsText)} />
              </div>
              <ol className="list-decimal list-inside space-y-2.5 text-[11px] text-muted-foreground leading-relaxed">
                <li>
                  <B>Obtener contenido de URL</B> Call <C>GET {exportEndpointUrl}</C> con el encabezado <C>Authorization: Bearer &lt;key&gt;</C>.
                </li>
                <li>
                  <B>Obtener valor del diccionario y validar</B>
                  <ul className="list-disc list-inside pl-3 mt-1 space-y-1">
                    <li>Obtener el valor de <C>id</C> in <C>Contenido de URL</C>.</li>
                    <li>Obtener el valor de <C>weight_kg</C> in <C>Contenido de URL</C>.</li>
                    <li><B>If</B> <C>weight_kg</C> (<C>Valor del diccionario</C>) es menor o igual que <C>0</C> &rarr; <B>Detener este atajo</B>. (Also verify <C>id</C> tiene un valor cuando hoy no hay un registro.)</li>
                    <li><B>Fin del condicional</B></li>
                  </ul>
                </li>
                <li>
                  <B>Leer la fecha y comprobar si ya se registró</B>
                  <ul className="list-disc list-inside pl-3 mt-1 space-y-1">
                    <li>Obtener el valor de <C>recorded_at</C> in <C>Contenido de URL</C>.</li>
                    <li><B>Obtener fechas de</B> <C>recorded_at</C> (<C>Valor del diccionario</C>).</li>
                    <li><B>Obtener archivo de</B> <C>Shortcuts</C> en la ruta <C>opencalory-last-weight-id.txt</C> (con <em>Mostrar error si no se encuentra</em> desactivado).</li>
                  </ul>
                </li>
                <li>
                  <B>Registrar el peso en Salud y guardar el ID</B>
                  <ul className="list-disc list-inside pl-3 mt-1 space-y-1">
                    <li>
                      <B>If</B> <C>File</C> es distinto de <C>id</C> (<C>Valor del diccionario</C>):
                      <ul className="list-disc list-inside pl-3.5 mt-1 space-y-1">
                        <li><B>Registrar muestra de Salud</B> Tipo = <C>Peso</C>, valor = <C>weight_kg</C> (<C>Valor del diccionario</C>) <C>kg</C>, fecha = <C>Dates</C>.</li>
                        <li><B>Texto</B> Establecer en <C>id</C> (<C>Valor del diccionario</C>).</li>
                        <li><B>Guardar</B> <C>Text</C> to <C>Shortcuts</C> (ruta: <C>opencalory-last-weight-id.txt</C>, con <em>Sobrescribir si el archivo ya existe</em> activado).</li>
                      </ul>
                    </li>
                    <li><B>Fin del condicional</B></li>
                  </ul>
                </li>
                <li>
                  <B>Automatizar la sincronización diaria</B> Abrí la pestaña <B>Automation</B> en Atajos &rarr; tocá <B>+</B> &rarr; <B>Momento del día</B> &rarr; elegí la hora de sincronización (por ejemplo, <C>11:30 PM</C>), seleccioná <B>Diariamente</B> and <B>Ejecutar inmediatamente</B> &rarr; tocá <B>Siguiente</B> y elegí tu atajo (<C>Ejecutar atajo</C> &rarr; seleccioná el atajo que creaste).
                </li>
              </ol>
            </div>
          </div>
        ) : (
          <div role="tabpanel" id="apple-health-panel-import" aria-labelledby="apple-health-tab-import" className="space-y-3">
            <div className="bg-surface-sub rounded-xl p-3 space-y-3 text-xs">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-card border border-border font-mono text-[10px] font-semibold text-foreground">POST</span>
                    <span className="text-[11px] text-muted-foreground">URL de importación</span>
                  </div>
                  <CopySnippetButton copied={copiedField === 'import-url'} label="Copiar URL" onClick={() => void handleCopy('import-url', importEndpointUrl)} />
                </div>
                <div className="font-mono text-[11px] text-foreground bg-card border border-border rounded-lg px-2.5 py-1.5 break-all">{importEndpointUrl}</div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Upserts one Apple Health weigh-in per calendar day (<C>w_apple_health_&lt;YYYY-MM-DD&gt;</C>, entre 20 y 400 kg). La ruta <C>GET /api/weight/latest</C> omite los registros importados para evitar duplicados.
                </p>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-muted-foreground">Encabezados de la solicitud</span>
                  <CopySnippetButton copied={copiedField === 'import-header'} label="Copiar encabezados" onClick={() => void handleCopy('import-header', importHeadersSnippet)} />
                </div>
                <pre className="font-mono text-[11px] text-foreground bg-card border border-border rounded-lg px-2.5 py-1.5 overflow-x-auto leading-relaxed">
                  {importHeadersSnippet}
                </pre>
              </div>
            </div>

            <div className="bg-surface-sub rounded-xl p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-foreground">Cuerpo JSON de la solicitud</span>
                <CopySnippetButton copied={copiedField === 'import-body'} label="Copiar cuerpo" copiedLabel="Cuerpo copiado" onClick={() => void handleCopy('import-body', importBodySnippet)} />
              </div>
              <pre className="font-mono text-[11px] tabular-nums text-foreground bg-card border border-border rounded-lg p-2.5 overflow-x-auto leading-relaxed">
                {importBodySnippet}
              </pre>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Send <C>weight_kg</C> or <C>weight_lb</C>. Optional <C>date</C> (<C>YYYY-MM-DD</C>) and <C>recorded_at</C> (ISO-8601) are also supported.
              </p>
            </div>

            <div className="bg-surface-sub rounded-xl p-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">Importar desde Salud de Apple en cuatro pasos</span>
                <CopySnippetButton copied={copiedField === 'import-steps'} label="Copiar pasos" copiedLabel="Guía copiada" onClick={() => void handleCopy('import-steps', importStepsText)} />
              </div>
              <ol className="list-decimal list-inside space-y-2.5 text-[11px] text-muted-foreground leading-relaxed">
                <li>
                  <B>Buscar muestras de Salud</B> Tipo = <C>Peso</C>, filtro = <C>Fecha de inicio en el último día</C>, ordenar por = <C>Fecha de inicio</C> (<C>Más reciente primero</C>), límite = <C>1</C>.
                </li>
                <li>
                  <B>Validar muestra</B> <B>If</B> <C>Muestras de Salud</C> no contiene ningún valor &rarr; <B>Detener este atajo</B>. Read its numeric <C>Value</C> (kg or lb) and <C>Fecha de inicio</C>.
                </li>
                <li>
                  <B>Obtener contenido de URL</B> Seleccioná el método <C>POST</C>, ingresá la URL <C>{importEndpointUrl}</C>y agregá los encabezados <C>Authorization: Bearer &lt;key&gt;</C> and <C>Content-Type: application/json</C>y enviá el cuerpo como <C>JSON</C> con <C>weight_kg</C> (or <C>weight_lb</C>), <C>tz: &quot;{timeZone}&quot;</C>, and <C>recorded_at</C> (desde <C>Fecha de inicio</C> en formato ISO-8601).
                </li>
                <li>
                  <B>Automatizar la sincronización diaria</B> En la pestaña <B>Automation</B> creá una automatización de <B>Momento del día</B> y elegí <B>Diariamente</B> and <B>Ejecutar inmediatamente</B> para importar automáticamente tu último peso de Salud.
                </li>
              </ol>
            </div>
          </div>
        )}
      </details>
    </section>
  );
}
