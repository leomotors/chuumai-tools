<script lang="ts">
  import { LoaderCircle, Search } from "@lucide/svelte";

  import { getBackgroundMapping, getVersionNameMapping } from "$lib/constants";
  import type { MusicDataViewSchema } from "$lib/functions/musicData";
  import { getDefaultVersion, getEnabledVersions } from "$lib/version";

  import { constantFromLevel } from "@repo/core/maimai";
  import {
    chartLevelEditSchema,
    compareSortableValues,
    parseConstantInput,
    parseDateInput,
    releaseDateEditSchema,
    ReleaseDateIntlAssist,
  } from "@repo/core/web";
  import type { StdChartDifficulty } from "@repo/types/maimai";
  import { Button } from "@repo/ui/atom/button";
  import { Checkbox } from "@repo/ui/atom/checkbox";
  import { Label } from "@repo/ui/atom/label";
  import * as Select from "@repo/ui/atom/select";
  import * as Table from "@repo/ui/atom/table";
  import { ChartLevelEditor } from "@repo/ui/molecule/ChartLevelEditor";
  import { ReleaseDateEditor } from "@repo/ui/molecule/ReleaseDateEditor";
  import {
    ReleaseDateSortHeader,
    type ReleaseDateSortMode,
  } from "@repo/ui/molecule/ReleaseDateSortHeader";
  import { SortableHeader } from "@repo/ui/molecule/sortable-header";

  import type { PageData } from "./$types";
  import ChartLevelCell from "./ChartLevelCell.svelte";

  let { data }: { data: PageData } = $props();
  let isAdmin = $derived(data.isAdmin);

  let selectedVersion = $state<string>("");
  let searchQuery = $state<string>("");
  let debouncedSearchQuery = $state<string>("");
  let sortField = $state<keyof MusicDataViewSchema>("releaseDate");
  let sortDirection = $state<"asc" | "desc">("desc");
  let currentPage = $state<number>(1);
  let filterNullConstant = $state<boolean>(false);
  let releaseDateSortMode = $state<ReleaseDateSortMode>("jp");

  let musicData = $state<MusicDataViewSchema[]>([]);
  let loading = $state<boolean>(false);
  let error = $state<string>("");

  const pageSize = 50;
  const enabledVersions = getEnabledVersions();

  function getVersionSortValue(version: string | null | undefined) {
    const index = enabledVersions.indexOf(version ?? "");
    return index === -1 ? Number.NEGATIVE_INFINITY : -index;
  }

  $effect(() => {
    if (enabledVersions.length > 0 && !selectedVersion) {
      selectedVersion = getDefaultVersion();
    }
  });

  // Fetch data when version changes
  $effect(() => {
    if (selectedVersion) {
      fetchMusicData();
    }
  });

  async function fetchMusicData() {
    loading = true;
    error = "";
    try {
      const response = await fetch(
        `/api/musicData?version=${encodeURIComponent(selectedVersion)}`,
      );
      if (!response.ok) {
        throw new Error(`Failed to fetch data: ${response.statusText}`);
      }
      musicData = await response.json();

      currentPage = 1; // Reset to first page
    } catch (e) {
      error = e instanceof Error ? e.message : "Unknown error";
      musicData = [];
    } finally {
      loading = false;
    }
  }

  // Debounce search query
  let debounceTimeout: NodeJS.Timeout;
  let debouncePending = $state<boolean>(false);
  function handleInputChange() {
    debouncePending = true;

    if (debounceTimeout) {
      clearTimeout(debounceTimeout);
    }

    debounceTimeout = setTimeout(() => {
      debouncedSearchQuery = searchQuery;
      currentPage = 1; // Reset to first page on new search
      debouncePending = false;
    }, 300);
  }

  // Client-side filtering and sorting
  let filteredAndSortedData = $derived.by(() => {
    let result = [...musicData];

    // Filter by search query
    if (debouncedSearchQuery.trim()) {
      const query = debouncedSearchQuery.toLowerCase();
      result = result.filter(
        (item) =>
          item.title.toLowerCase().includes(query) ||
          item.artist.toLowerCase().includes(query),
      );
    }

    // Filter null constants
    if (filterNullConstant) {
      result = result.filter(
        (item) =>
          item.basic?.constant == null ||
          item.advanced?.constant == null ||
          item.expert?.constant == null ||
          item.master?.constant == null ||
          (item.remaster && item.remaster.constant == null),
      );
    }

    // Sort
    result.sort((a, b) => {
      let aVal: unknown;
      let bVal: unknown;

      // Handle difficulty columns
      if (
        sortField === "basic" ||
        sortField === "advanced" ||
        sortField === "expert" ||
        sortField === "master" ||
        sortField === "remaster"
      ) {
        const aChart = a[sortField];
        const bChart = b[sortField];

        if (!aChart && !bChart) return 0;
        if (!aChart) return 1;
        if (!bChart) return -1;

        aVal = aChart.constant ?? constantFromLevel(aChart.level);
        bVal = bChart.constant ?? constantFromLevel(bChart.level);
      } else if (sortField === "releasedVersion") {
        aVal = getVersionSortValue(a.releasedVersion);
        bVal = getVersionSortValue(b.releasedVersion);
      } else {
        aVal = a[sortField as keyof MusicDataViewSchema];
        bVal = b[sortField as keyof MusicDataViewSchema];
        return compareSortableValues(aVal, bVal, sortDirection);
      }

      const comparison =
        typeof aVal === "number" && typeof bVal === "number"
          ? aVal - bVal
          : String(aVal).localeCompare(String(bVal));

      return sortDirection === "asc" ? comparison : -comparison;
    });

    return result;
  });

  // Pagination
  let paginatedData = $derived.by(() => {
    const data = filteredAndSortedData;
    const start = (currentPage - 1) * pageSize;
    return data.slice(start, start + pageSize);
  });

  let totalPages = $derived(Math.ceil(filteredAndSortedData.length / pageSize));

  const isReleaseDateSorting = $derived(
    sortField === "releaseDate" || sortField === "releaseDateIntl",
  );

  function releaseSortField(): "releaseDate" | "releaseDateIntl" {
    return releaseDateSortMode === "jp" ? "releaseDate" : "releaseDateIntl";
  }

  function handleReleaseSort() {
    handleSort(releaseSortField());
  }

  function handleReleaseDateModeChange(mode: ReleaseDateSortMode) {
    releaseDateSortMode = mode;
    if (sortField === "releaseDate" || sortField === "releaseDateIntl") {
      sortField = mode === "jp" ? "releaseDate" : "releaseDateIntl";
      currentPage = 1;
    }
  }

  function handleSort(
    field:
      | keyof MusicDataViewSchema
      | "basic"
      | "advanced"
      | "expert"
      | "master"
      | "remaster",
  ) {
    if (sortField === field) {
      sortDirection = sortDirection === "asc" ? "desc" : "asc";
    } else {
      sortField = field;
      sortDirection = "desc";
    }
    currentPage = 1;
  }

  async function saveChartLevel(
    song: MusicDataViewSchema,
    difficulty: StdChartDifficulty,
    raw: { level: string; constant: string },
  ) {
    const constant = parseConstantInput(raw.constant);
    const parsed = chartLevelEditSchema.safeParse({
      level: raw.level,
      constant,
    });

    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Invalid input");
    }

    const response = await fetch("/api/musicData", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        musicTitle: song.title,
        chartType: song.chartType,
        version: selectedVersion,
        difficulty,
        level: parsed.data.level,
        constant: parsed.data.constant,
      }),
    });

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new Error(body?.message ?? `Failed to save (${response.status})`);
    }

    song[difficulty] = {
      level: parsed.data.level,
      constant: parsed.data.constant,
    };
  }

  // Session-only (per tab) memory of JP → Intl release dates set by the
  // admin, so the next song sharing a JP date gets its Intl date prefilled.
  // Reads sessionStorage only in the browser; on the server it stays empty.
  const releaseDateAssist = new ReleaseDateIntlAssist();

  async function saveReleaseDate(
    song: MusicDataViewSchema,
    raw: { releaseDate: string; releaseDateIntl: string },
  ) {
    const parsed = releaseDateEditSchema.safeParse({
      releaseDate: parseDateInput(raw.releaseDate),
      releaseDateIntl: parseDateInput(raw.releaseDateIntl),
    });

    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Invalid input");
    }

    const response = await fetch("/api/musicData/releaseDate", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        musicTitle: song.title,
        chartType: song.chartType,
        releaseDate: parsed.data.releaseDate,
        releaseDateIntl: parsed.data.releaseDateIntl,
      }),
    });

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new Error(body?.message ?? `Failed to save (${response.status})`);
    }

    releaseDateAssist.remember(
      parsed.data.releaseDate,
      parsed.data.releaseDateIntl,
    );
    song.releaseDate = parsed.data.releaseDate ?? undefined;
    song.releaseDateIntl = parsed.data.releaseDateIntl ?? undefined;
  }
</script>

{#snippet releaseDateText(song: MusicDataViewSchema)}
  <span class="block">{song.releaseDate || "-"}</span>
  {#if song.releaseDateIntl !== song.releaseDate}
    <span class="block text-sm text-gray-700">
      {song.releaseDateIntl || "-"}
    </span>
  {/if}
{/snippet}

{#snippet diffCell(
  song: MusicDataViewSchema,
  difficulty: StdChartDifficulty,
  chart: MusicDataViewSchema["basic"],
  bgClass: string,
)}
  <Table.Cell class="text-gray-700 {bgClass}">
    {#if isAdmin}
      <ChartLevelEditor
        level={chart?.level ?? ""}
        constant={chart?.constant ?? null}
        title={`${song.title} — ${difficulty.toUpperCase()}`}
        onsave={(raw) => saveChartLevel(song, difficulty, raw)}
      >
        {#if chart}
          <ChartLevelCell {...chart} {difficulty} />
        {:else}
          <span class="text-gray-400">-</span>
        {/if}
      </ChartLevelEditor>
    {:else if chart}
      <ChartLevelCell {...chart} {difficulty} />
    {/if}
  </Table.Cell>
{/snippet}

<div
  class="min-h-screen bg-fixed bg-cover bg-center bg-no-repeat pt-24"
  style="background-image: url('{getBackgroundMapping(selectedVersion)}');"
>
  <div class="container mx-auto max-w-7xl px-4 pb-8">
    <!-- Header with glass effect -->
    <div
      class="mb-6 rounded-xl border border-white/20 bg-white/70 p-6 shadow-lg backdrop-blur-md"
    >
      <h1 class="mb-4 text-3xl font-bold text-gray-900">Music Data</h1>

      <!-- Controls -->
      <div class="flex flex-col gap-4 md:flex-row md:items-end">
        <!-- Version Selector -->
        <div class="flex-1">
          <label
            for="version"
            class="mb-2 block text-sm font-medium text-gray-900"
          >
            Game Version
          </label>
          <Select.Root type="single" bind:value={selectedVersion}>
            <Select.Trigger class="w-full bg-white/90 backdrop-blur-sm">
              {getVersionNameMapping(selectedVersion) || "Select version"}
            </Select.Trigger>
            <Select.Content class="bg-white/95 backdrop-blur-md">
              {#each enabledVersions as version (version)}
                <Select.Item value={version}>
                  {getVersionNameMapping(version)}
                </Select.Item>
              {/each}
            </Select.Content>
          </Select.Root>
        </div>

        <!-- Search -->
        <div class="flex-1">
          <label
            for="search"
            class="mb-2 block text-sm font-medium text-gray-900"
          >
            Search
          </label>
          <div class="relative">
            <Search
              class="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-900 z-10"
            />
            <input
              id="search"
              type="text"
              bind:value={searchQuery}
              oninput={handleInputChange}
              placeholder="Search by title, artist, or ID..."
              class="w-full rounded-md border border-white/20 bg-white/90 py-2 pl-10 pr-4 {debouncePending
                ? 'pr-10'
                : ''} backdrop-blur-sm focus:border-white/40 focus:outline-none focus:ring-2 focus:ring-white/20"
            />
            {#if debouncePending}
              <LoaderCircle
                class="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-gray-900 z-10 animate-spin"
              />
            {/if}
          </div>
        </div>
      </div>

      <!-- Null Filter (admin only) -->
      {#if isAdmin}
        <div class="mt-4 flex items-center gap-3">
          <Checkbox
            id="null-filter"
            class="bg-white"
            bind:checked={filterNullConstant}
          />
          <Label for="null-filter">Show songs with missing constant data</Label>
        </div>
      {/if}

      <!-- Note -->
      <div class="mt-4 text-sm text-gray-700">
        <p>
          Note 1: The data shown here is primarily used for other functions in
          this website and not meant to be up-to-date or accurate database. See
          about page for data source.
        </p>
        <p>
          Note 2: Release Date in first line is JP Version while second line is
          Intl Version. Released Version in parenthesis show International
          Version if it is different in some cases.
        </p>
      </div>

      <!-- Stats -->
      <div class="mt-4 text-sm text-gray-700">
        {#if !loading && musicData.length > 0}
          <p>
            Showing {paginatedData.length} of {filteredAndSortedData.length} songs
            {#if debouncedSearchQuery.trim() || filterNullConstant}
              (filtered from {musicData.length} total)
            {/if}
          </p>
        {:else}
          <p>Showing 0 of 0 songs</p>
        {/if}
        <p>"-" means no data</p>
      </div>
    </div>

    <!-- Table with glass effect -->
    {#if loading}
      <div
        class="flex items-center justify-center rounded-xl border border-white/20 bg-white/70 p-12 backdrop-blur-md"
      >
        <div class="text-lg text-black">Loading...</div>
      </div>
    {:else if error}
      <div
        class="rounded-xl border border-red-500/20 bg-red-500/10 p-6 backdrop-blur-md"
      >
        <div class="text-lg text-red-200">Error: {error}</div>
      </div>
    {:else if musicData.length === 0}
      <div
        class="flex items-center justify-center rounded-xl border border-white/20 bg-white/70 p-12 backdrop-blur-md"
      >
        <div class="text-lg text-black">No data available</div>
      </div>
    {:else}
      <div
        class="rounded-xl border border-white/20 bg-white/70 backdrop-blur-md"
      >
        <div class="overflow-x-auto">
          <Table.Root>
            <Table.Header>
              <Table.Row class="border-white/20 hover:bg-white/5">
                <Table.Head
                  class="cursor-pointer text-gray-900 hover:text-gray-700"
                  onclick={handleReleaseSort}
                >
                  <ReleaseDateSortHeader
                    isSorting={isReleaseDateSorting}
                    {sortDirection}
                    mode={releaseDateSortMode}
                    onModeChange={handleReleaseDateModeChange}
                  />
                </Table.Head>
                <Table.Head class="text-gray-900 hover:text-gray-700">
                  Image
                </Table.Head>
                <Table.Head
                  class="cursor-pointer text-gray-900 hover:text-gray-700"
                  onclick={() => handleSort("title")}
                >
                  <SortableHeader
                    isSorting={sortField === "title"}
                    {sortDirection}
                  >
                    Title
                  </SortableHeader>
                </Table.Head>
                <Table.Head
                  class="cursor-pointer text-gray-900 hover:text-gray-700"
                  onclick={() => handleSort("artist")}
                >
                  <SortableHeader
                    isSorting={sortField === "artist"}
                    {sortDirection}
                  >
                    Artist
                  </SortableHeader>
                </Table.Head>
                <Table.Head
                  class="cursor-pointer text-gray-900 hover:text-gray-700"
                  onclick={() => handleSort("releasedVersion")}
                >
                  <SortableHeader
                    isSorting={sortField === "releasedVersion"}
                    {sortDirection}
                  >
                    Version
                  </SortableHeader>
                </Table.Head>
                <Table.Head class="text-center text-gray-900">
                  Chart Type
                </Table.Head>
                <Table.Head
                  class="cursor-pointer text-center text-gray-900 hover:text-gray-700"
                  onclick={() => handleSort("basic")}
                >
                  <SortableHeader
                    isSorting={sortField === "basic"}
                    {sortDirection}
                    align="center"
                  >
                    BAS
                  </SortableHeader>
                </Table.Head>
                <Table.Head
                  class="cursor-pointer text-center text-gray-900 hover:text-gray-700"
                  onclick={() => handleSort("advanced")}
                >
                  <SortableHeader
                    isSorting={sortField === "advanced"}
                    {sortDirection}
                    align="center"
                  >
                    ADV
                  </SortableHeader>
                </Table.Head>
                <Table.Head
                  class="cursor-pointer text-center text-gray-900 hover:text-gray-700"
                  onclick={() => handleSort("expert")}
                >
                  <SortableHeader
                    isSorting={sortField === "expert"}
                    {sortDirection}
                    align="center"
                  >
                    EXP
                  </SortableHeader>
                </Table.Head>
                <Table.Head
                  class="cursor-pointer text-center text-gray-900 hover:text-gray-700"
                  onclick={() => handleSort("master")}
                >
                  <SortableHeader
                    isSorting={sortField === "master"}
                    {sortDirection}
                    align="center"
                  >
                    MAS
                  </SortableHeader>
                </Table.Head>
                <Table.Head
                  class="cursor-pointer text-center text-gray-900 hover:text-gray-700"
                  onclick={() => handleSort("remaster")}
                >
                  <SortableHeader
                    isSorting={sortField === "remaster"}
                    {sortDirection}
                    align="center"
                  >
                    Re:MAS
                  </SortableHeader>
                </Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {#each paginatedData as song (song.title + song.chartType)}
                <Table.Row class="border-white/20 text-center">
                  <Table.Cell class="font-medium text-gray-900">
                    {#if isAdmin}
                      <ReleaseDateEditor
                        releaseDate={song.releaseDate}
                        releaseDateIntl={song.releaseDateIntl}
                        title={`${song.title} (${song.chartType.toUpperCase()})`}
                        suggestIntl={(jp) => releaseDateAssist.suggest(jp)}
                        onsave={(raw) => saveReleaseDate(song, raw)}
                      >
                        {@render releaseDateText(song)}
                      </ReleaseDateEditor>
                    {:else}
                      {@render releaseDateText(song)}
                    {/if}
                  </Table.Cell>
                  <Table.Cell>
                    <img
                      src={song.image
                        ? `/api/imageProxy?img=${song.image}`
                        : "/placeholder.svg"}
                      alt="Jacket"
                      class="w-14 h-14 min-w-14 sm:w-20 sm:h-20 sm:min-w-20"
                    />
                  </Table.Cell>
                  <Table.Cell class="max-w-xs whitespace-normal text-gray-900">
                    <a
                      href="/data/{encodeURIComponent(song.title)}"
                      class="text-blue-600 hover:text-blue-800 hover:underline"
                    >
                      {song.title}
                    </a>
                  </Table.Cell>
                  <Table.Cell class="max-w-xs whitespace-normal text-gray-900">
                    {song.artist}
                  </Table.Cell>
                  <Table.Cell class="font-medium text-gray-900">
                    <div>
                      {song.releasedVersion || "-"}
                      {#if song.releasedVersionIntl}
                        <br />
                        ({song.releasedVersionIntl})
                      {/if}
                    </div>
                  </Table.Cell>
                  <Table.Cell class="font-medium text-gray-900 text-center">
                    <img
                      src="/charttype/{song.chartType}.png"
                      alt={song.chartType}
                      class="w-16 mx-auto"
                    />
                  </Table.Cell>
                  {@render diffCell(
                    song,
                    "basic",
                    song.basic,
                    "bg-green-500/20",
                  )}
                  {@render diffCell(
                    song,
                    "advanced",
                    song.advanced,
                    "bg-orange-500/20",
                  )}
                  {@render diffCell(
                    song,
                    "expert",
                    song.expert,
                    "bg-red-500/20",
                  )}
                  {@render diffCell(
                    song,
                    "master",
                    song.master,
                    "bg-purple-500/20",
                  )}
                  {@render diffCell(
                    song,
                    "remaster",
                    song.remaster,
                    "bg-[#dcaaff]/30",
                  )}
                </Table.Row>
              {/each}
            </Table.Body>
          </Table.Root>
        </div>

        <!-- Pagination -->
        <div
          class="flex items-center justify-between border-t border-white/20 px-6 py-4"
        >
          <div class="text-sm text-gray-700">
            Page {currentPage} of {totalPages}
          </div>
          <div class="flex gap-2">
            {#if totalPages > 1}
              <Button
                variant="outline"
                size="sm"
                onclick={() => (currentPage = 1)}
                disabled={currentPage === 1}
                class="bg-white/90 backdrop-blur-sm disabled:opacity-50"
              >
                First
              </Button>
              <Button
                variant="outline"
                size="sm"
                onclick={() => currentPage--}
                disabled={currentPage === 1}
                class="bg-white/90 backdrop-blur-sm disabled:opacity-50"
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onclick={() => currentPage++}
                disabled={currentPage === totalPages}
                class="bg-white/90 backdrop-blur-sm disabled:opacity-50"
              >
                Next
              </Button>
              <Button
                variant="outline"
                size="sm"
                onclick={() => (currentPage = totalPages)}
                disabled={currentPage === totalPages}
                class="bg-white/90 backdrop-blur-sm disabled:opacity-50"
              >
                Last
              </Button>
            {/if}
          </div>
        </div>
      </div>
    {/if}
  </div>
</div>
