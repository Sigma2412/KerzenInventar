<script lang="ts">
  import { SvelteMap } from 'svelte/reactivity';
  import ItemImage from '../common/ItemImage.svelte';
  import Modal from '../common/Modal.svelte';
  import { inventory } from '../../app/inventory.svelte';
  import { sync } from '../../app/sync.svelte';
  import { ui } from '../../app/ui.svelte';
  import type { InventoryNode } from '../../domain/model';
  import type { Conflict, Side } from '../../domain/merge';
  import { formatPrice, formatWeight, nodeLabel } from '../../domain/format';

  // Auch frühere Entscheidungen bleiben erhalten: Aus ihnen können Folgekonflikte entstehen.
  const choices = new SvelteMap<string, Side>();

  const conflicts = $derived(sync.open?.conflicts ?? []);
  const allChosen = $derived(conflicts.every((c) => choices.has(c.key)));
  const nodesOf = $derived({
    local: new Map(inventory.nodes.map((n) => [n.id, n])),
    remote: new Map((sync.open?.remote ?? []).map((n) => [n.id, n])),
  });

  /** Konflikte desselben Eintrags zusammen anzeigen */
  const groups = $derived.by(() => {
    const byId = new Map<string, Conflict[]>();
    for (const c of conflicts) byId.set(c.id, [...(byId.get(c.id) ?? []), c]);
    return [...byId.entries()];
  });

  const FIELD_LABELS: Record<string, string> = {
    priceCents: 'Preis',
    parentId: 'Ort',
    name: 'Name',
    size: 'Größe',
    imageFileId: 'Foto',
    notes: 'Notiz',
    weightGrams: 'Gewicht',
    costCents: 'Kosten',
    moldCount: 'Anzahl Formen',
    wick: 'Docht',
    target: 'Soll',
    actual: 'Haben',
    discontinued: 'Sortiment',
    sortIndex: 'Sortierung',
  };

  function pathOf(id: string | null, side: Side): string {
    const labels: string[] = [];
    let node = id === null ? undefined : nodesOf[side].get(id);
    while (node) {
      labels.unshift(nodeLabel(node));
      node = node.parentId === null ? undefined : nodesOf[side].get(node.parentId);
    }
    return labels.join(' › ');
  }

  function fieldValue(node: InventoryNode, field: string, side: Side): string {
    const value = (node as unknown as Record<string, unknown>)[field];
    if (field === 'parentId') return pathOf(node.parentId, side);
    if (field === 'priceCents') return formatPrice(value as number);
    if (field === 'discontinued') return value ? 'ausgelistet' : 'im Sortiment';
    if (value === undefined) return '– keine Angabe –';
    if (field === 'costCents') return formatPrice(value as number);
    if (field === 'weightGrams') return formatWeight(value as number);
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
  }

  function summary(node: InventoryNode, side: Side): string {
    if (node.type !== 'item') return `Behalten: ${pathOf(node.id, side)}`;
    const state = node.discontinued ? ', ausgelistet' : '';
    return `Behalten: ${pathOf(node.id, side)} (Haben ${node.actual}, Soll ${node.target}${state})`;
  }

  function title(c: Conflict): string {
    if (c.kind === 'cycle') return c.nodes.map(nodeLabel).join(' / ');
    if (c.kind === 'orphan') return nodeLabel(c.node);
    return nodeLabel(c.local);
  }

  function question(c: Conflict): string {
    switch (c.kind) {
      case 'field':
        return FIELD_LABELS[c.field] ?? `Angabe aus einer neueren App-Version (${c.field})`;
      case 'delete':
        return 'Auf einem Gerät gelöscht, auf dem anderen geändert';
      case 'orphan':
        return `Kategorie gelöscht, auf dem anderen Gerät aber noch benutzt für: ${c.children.map(nodeLabel).join(', ')}`;
      case 'cycle':
        return 'Diese Kategorien wurden gegenseitig ineinander verschoben';
    }
  }

  function option(c: Conflict, side: Side): string {
    switch (c.kind) {
      case 'field':
        return fieldValue(c[side], c.field, side);
      case 'delete':
        return c.deletedBy === side ? 'Löschen' : summary(c[side], side);
      case 'orphan':
        return c.deletedBy === side ? 'Mit Inhalt löschen' : 'Kategorie und Inhalt behalten';
      case 'cycle':
        return c.nodes.map((n) => pathOf(n.id, side)).join('; ');
    }
  }

  /** Bei einem Konflikt um das Foto werden die Bilder selbst gezeigt */
  function imageOf(c: Conflict, side: Side): string | undefined {
    if (c.kind !== 'field' || c.field !== 'imageFileId') return undefined;
    const node = c[side];
    return node.type === 'item' ? node.imageFileId : undefined;
  }

  function changedAt(c: Conflict, side: Side): string {
    if (c.kind !== 'field' && c.kind !== 'delete') return '';
    const date = new Date(c[side].updatedAt);
    return date.toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
  }

  function chooseAll(side: Side) {
    for (const c of conflicts) choices.set(c.key, side);
  }

  async function apply() {
    await sync.run(new Map(choices));
    if (!sync.open && !sync.error) ui.close();
  }
</script>

<Modal title="Konflikte lösen" onclose={() => ui.close()}>
  {#if conflicts.length === 0}
    <p>Es gibt keine offenen Konflikte.</p>
    <div class="form-actions">
      <button class="btn btn-primary" onclick={() => ui.close()}>OK</button>
    </div>
  {:else}
    <p>
      Diese Einträge wurden auf zwei Geräten unterschiedlich geändert. Wähle jeweils die Version, die
      gelten soll. Bis dahin wird nichts übertragen.
    </p>
    <div class="all">
      <button class="btn" onclick={() => chooseAll('local')}>Überall meine</button>
      <button class="btn" onclick={() => chooseAll('remote')}>Überall andere</button>
    </div>

    {#each groups as [id, list] (id)}
      <section>
        <h3>{title(list[0]!)}</h3>
        {#each list as c (c.key)}
          <fieldset>
            <legend>{question(c)}</legend>
            <div class="options">
              {#each ['local', 'remote'] as const as side (side)}
                <label class={{ selected: choices.get(c.key) === side }}>
                  <input
                    type="radio"
                    name={c.key}
                    checked={choices.get(c.key) === side}
                    onchange={() => choices.set(c.key, side)}
                  />
                  <span>
                    <small>{side === 'local' ? 'Meine Version' : 'Andere Version'}</small>
                    {#if imageOf(c, side)}
                      <ItemImage id={imageOf(c, side)!} size="full" alt="Foto" />
                    {:else}
                      <strong>{option(c, side)}</strong>
                    {/if}
                    <small>{changedAt(c, side)}</small>
                  </span>
                </label>
              {/each}
            </div>
          </fieldset>
        {/each}
      </section>
    {/each}

    {#if sync.error}<p class="form-error" role="alert">{sync.error}</p>{/if}
    <div class="form-actions">
      <button class="btn" onclick={() => ui.close()}>Später</button>
      <button class="btn btn-primary" disabled={!allChosen || sync.running} onclick={apply}>
        {sync.running ? 'Synchronisiere …' : 'Übernehmen'}
      </button>
    </div>
  {/if}
</Modal>

<style>
  p {
    margin: 0 0 0.75rem;
  }

  .all {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
    margin-bottom: 0.75rem;
  }

  section {
    margin-bottom: 0.75rem;
    padding: 0.75rem;
    border: 1px solid var(--color-border);
    border-radius: 10px;
  }

  h3 {
    margin: 0 0 0.25rem;
    font-size: 1rem;
    overflow-wrap: anywhere;
  }

  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0.25rem 0;
    border: none;
  }

  legend {
    padding: 0;
    font-size: 0.85rem;
    color: var(--color-text-muted);
  }

  .options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5rem;
  }

  label {
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
    padding: 0.5rem;
    border: 2px solid var(--color-border);
    border-radius: 8px;
    cursor: pointer;
  }

  label.selected {
    border-color: var(--color-primary);
    background: #f6efe5;
  }

  label input {
    margin-top: 0.2rem;
    accent-color: var(--color-primary);
  }

  label span {
    display: flex;
    flex-direction: column;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  small {
    color: var(--color-text-muted);
  }
</style>
