<script lang="ts">
  import { ChevronDown, Layers } from "@lucide/svelte";
  import { SvelteSet } from "svelte/reactivity";

  import RatingMusicCard from "$lib/components/dashboard/RatingMusicCard.svelte";

  import {
    type ChuniScoreSummary,
    summarizeChuniScores,
  } from "@repo/core/chuni";
  import {
    chuniLevelLadder,
    filterByLevelRange,
    groupScoresByConstant,
  } from "@repo/core/web";
  import { Button } from "@repo/ui/atom/button";
  import { LevelRangeFilter } from "@repo/ui/molecule/LevelRangeFilter";
  import { cn } from "@repo/ui/utils";

  let { data } = $props();

  const formatScore = (score: number) => Math.round(score).toLocaleString();

  function scoreItems(s: ChuniScoreSummary): [string, number][] {
    return [
      ["Min", s.min],
      ["Max", s.max],
      ["Mean", s.mean],
      ["Med", s.median],
    ];
  }

  const ladder = chuniLevelLadder;
  let minLevelIndex = $state(0);
  let maxLevelIndex = $state(ladder.levels.length - 1);
  const collapsed = new SvelteSet<number>();

  const getConstant = (record: { constant: number }) => record.constant;

  const groups = $derived(
    data.music
      ? groupScoresByConstant(
          filterByLevelRange(
            data.music.total,
            getConstant,
            ladder,
            minLevelIndex,
            maxLevelIndex,
          ),
          getConstant,
        )
      : [],
  );
  const totalCount = $derived(
    groups.reduce((sum, group) => sum + group.records.length, 0),
  );
  const allCollapsed = $derived(
    groups.length > 0 && groups.every((group) => collapsed.has(group.constant)),
  );

  function toggleGroup(constant: number) {
    if (collapsed.has(constant)) {
      collapsed.delete(constant);
    } else {
      collapsed.add(constant);
    }
  }

  function toggleAll() {
    if (allCollapsed) {
      collapsed.clear();
    } else {
      for (const group of groups) collapsed.add(group.constant);
    }
  }
</script>

{#if data.music}
  <section class="space-y-4">
    <div
      class="rounded-xl border border-gray-200/70 bg-white px-5 py-4 shadow-sm"
    >
      <div class="flex items-center gap-2">
        <Layers class="size-5 text-gray-700" />
        <h1 class="text-lg font-semibold text-gray-950">Scores by Constant</h1>
      </div>
      <p class="mt-1 text-xs text-gray-500">
        Job #{data.music.jobId} · {data.music.version} · {totalCount}
        {totalCount === 1 ? "chart" : "charts"}
      </p>
      <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
        <LevelRangeFilter
          levels={ladder.levels}
          bind:minIndex={minLevelIndex}
          bind:maxIndex={maxLevelIndex}
        />
        {#if groups.length > 0}
          <Button variant="outline" size="sm" onclick={toggleAll}>
            {allCollapsed ? "Expand all" : "Collapse all"}
          </Button>
        {/if}
      </div>
    </div>

    {#if groups.length === 0}
      <div
        class="rounded-xl border border-gray-200/70 bg-white px-5 py-8 text-center shadow-sm"
      >
        <h2 class="text-sm font-semibold text-gray-900">No scores found</h2>
        <p class="mt-1 text-xs text-gray-500">
          Try widening the level range, or scores appear after a completed
          scrape job.
        </p>
      </div>
    {:else}
      {#each groups as group (group.constant)}
        {@const isCollapsed = collapsed.has(group.constant)}
        {@const summary = summarizeChuniScores(group.records)}
        <div class="space-y-3">
          <button
            type="button"
            class="flex w-full cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-1 py-1 text-left transition-colors hover:bg-gray-100"
            aria-expanded={!isCollapsed}
            onclick={() => toggleGroup(group.constant)}
          >
            <span class="flex items-center gap-1.5">
              <ChevronDown
                class={cn(
                  "size-4 text-gray-500 transition-transform",
                  isCollapsed && "-rotate-90",
                )}
              />
              <span class="text-sm font-semibold text-gray-900">
                {group.constant.toFixed(1)}
              </span>
              <span class="text-xs text-gray-500">
                ({group.records.length}
                {group.records.length === 1 ? "chart" : "charts"})
              </span>
              <span
                class="ml-1 flex items-center gap-1.5"
                title="Lowest marks held by every chart"
              >
                {#if summary.minClearMark}
                  <img
                    src="/clearmark/{summary.minClearMark.toLowerCase()}.png"
                    alt={summary.minClearMark}
                    class="h-4 w-auto"
                  />
                {/if}
                <img
                  src="/rankmark/{summary.minRankIndex}.png"
                  alt={summary.minRank}
                  class="h-4"
                />
                {#if summary.minCombo}
                  <img
                    src="/lampmark/{summary.minCombo.toLowerCase()}.png"
                    alt={summary.minCombo}
                    class="h-4 w-auto"
                  />
                {/if}
                {#if summary.minFullChain}
                  <img
                    src="/lampmark/fullchain_{summary.minFullChain.toLowerCase()}.png"
                    alt="Full Chain {summary.minFullChain}"
                    class="h-4 w-auto"
                  />
                {/if}
              </span>
            </span>
            <span
              class="ml-auto flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-gray-500"
            >
              {#each scoreItems(summary) as [label, value] (label)}
                <span>
                  {label}
                  <span class="font-semibold tabular-nums text-gray-800">
                    {formatScore(value)}
                  </span>
                </span>
              {/each}
            </span>
          </button>
          {#if !isCollapsed}
            <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {#each group.records as music, index (`${music.id}-${music.difficulty}-${index}`)}
                <RatingMusicCard {music} {index} />
              {/each}
            </div>
          {/if}
        </div>
      {/each}
    {/if}
  </section>
{:else}
  <section
    class="rounded-xl border border-gray-200/70 bg-white px-5 py-8 text-center shadow-sm"
  >
    <h1 class="text-sm font-semibold text-gray-900">No score data yet</h1>
    <p class="mt-1 text-xs text-gray-500">
      Scores by constant appear after the first completed scrape job.
    </p>
  </section>
{/if}
