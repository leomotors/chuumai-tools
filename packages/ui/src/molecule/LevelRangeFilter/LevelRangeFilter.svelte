<script lang="ts">
  import * as Select from "@repo/ui/atom/select";

  let {
    levels,
    minIndex = $bindable(0),
    maxIndex = $bindable(levels.length - 1),
  }: {
    /** Level labels ordered from lowest to highest. */
    levels: string[];
    /** Index into `levels` of the lowest level shown (inclusive). */
    minIndex?: number;
    /** Index into `levels` of the highest level shown (inclusive). */
    maxIndex?: number;
  } = $props();

  // Keep the range ordered: moving one bound past the other drags it along.
  function setMin(value: string) {
    minIndex = Number(value);
    if (minIndex > maxIndex) maxIndex = minIndex;
  }

  function setMax(value: string) {
    maxIndex = Number(value);
    if (maxIndex < minIndex) minIndex = maxIndex;
  }
</script>

<div class="flex items-center gap-2 text-sm text-gray-700">
  <span class="font-medium">Level</span>
  <Select.Root type="single" value={minIndex.toString()} onValueChange={setMin}>
    <Select.Trigger class="h-8 w-20 bg-white" aria-label="Minimum level">
      {levels[minIndex]}
    </Select.Trigger>
    <Select.Content>
      {#each levels as level, index (level)}
        <Select.Item value={index.toString()}>{level}</Select.Item>
      {/each}
    </Select.Content>
  </Select.Root>
  <span>to</span>
  <Select.Root type="single" value={maxIndex.toString()} onValueChange={setMax}>
    <Select.Trigger class="h-8 w-20 bg-white" aria-label="Maximum level">
      {levels[maxIndex]}
    </Select.Trigger>
    <Select.Content>
      {#each levels as level, index (level)}
        <Select.Item value={index.toString()}>{level}</Select.Item>
      {/each}
    </Select.Content>
  </Select.Root>
</div>
