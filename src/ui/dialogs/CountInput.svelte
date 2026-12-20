<script lang="ts">
  /** Zahlenfeld für ganze Zahlen ≥ 0 mit − / + Knöpfen */
  let { label, value = $bindable() }: { label: string; value: number | null } = $props();

  function step(delta: number) {
    value = Math.max(0, (value ?? 0) + delta);
  }
</script>

<div class="field">
  <span>{label}</span>
  <div class="stepper">
    <button type="button" aria-label={`${label} verringern`} onclick={() => step(-1)}>−</button>
    <input
      type="number"
      inputmode="numeric"
      min="0"
      step="1"
      aria-label={label}
      bind:value
    />
    <button type="button" aria-label={`${label} erhöhen`} onclick={() => step(1)}>+</button>
  </div>
</div>

<style>
  .stepper {
    display: flex;
    align-items: stretch;
  }

  .stepper input {
    flex: 1;
    width: 100%;
    min-width: 0;
    border-radius: 0;
    text-align: center;
    -moz-appearance: textfield;
    appearance: textfield;
  }

  .stepper input::-webkit-inner-spin-button,
  .stepper input::-webkit-outer-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  button {
    width: 2.75rem;
    border: 1px solid var(--color-border);
    background: #f6efe5;
    font-size: 1.2rem;
    cursor: pointer;
  }

  button:first-child {
    border-right: none;
    border-radius: 10px 0 0 10px;
  }

  button:last-child {
    border-left: none;
    border-radius: 0 10px 10px 0;
  }
</style>
