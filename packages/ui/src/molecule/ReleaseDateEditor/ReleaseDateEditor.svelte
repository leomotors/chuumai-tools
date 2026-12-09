<script lang="ts">
  import type { Snippet } from "svelte";

  import { Button } from "@repo/ui/atom/button";
  import { Input } from "@repo/ui/atom/input";
  import { Label } from "@repo/ui/atom/label";
  import * as Popover from "@repo/ui/atom/popover";

  type SaveHandler = (value: {
    releaseDate: string;
    releaseDateIntl: string;
  }) => void | Promise<void>;

  let {
    releaseDate,
    releaseDateIntl,
    title,
    suggestIntl,
    onsave,
    children,
  }: {
    /** Current JP release date (YYYY-MM-DD), used as the initial form value. */
    releaseDate: string | null | undefined;
    /** Current Intl release date (YYYY-MM-DD). */
    releaseDateIntl: string | null | undefined;
    /** Optional heading shown above the form (e.g. song title). */
    title?: string;
    /**
     * Returns an Intl date to prefill for a JP date, if one is known. Used
     * only while the Intl field is empty and untouched.
     */
    suggestIntl?: (releaseDate: string) => string | undefined;
    /**
     * Called when the admin saves, with raw string inputs (blank clears).
     * Throw to surface an error inside the popover; it closes on success.
     */
    onsave: SaveHandler;
    /** The cell content that acts as the clickable trigger. */
    children: Snippet;
  } = $props();

  let open = $state(false);
  let jpInput = $state("");
  let intlInput = $state("");
  let intlPrefilled = $state(false);
  let saving = $state(false);
  let errorMessage = $state("");

  function applySuggestion() {
    if (intlInput !== "" && !intlPrefilled) return;
    const suggestion = jpInput ? suggestIntl?.(jpInput) : undefined;
    if (suggestion) {
      intlInput = suggestion;
      intlPrefilled = true;
    } else if (intlPrefilled) {
      intlInput = "";
      intlPrefilled = false;
    }
  }

  function handleOpenChange(next: boolean) {
    if (next) {
      // Reset the form to the current values every time it opens.
      jpInput = releaseDate ?? "";
      intlInput = releaseDateIntl ?? "";
      intlPrefilled = false;
      errorMessage = "";
      applySuggestion();
    }
  }

  async function handleSave() {
    saving = true;
    errorMessage = "";

    try {
      await onsave({ releaseDate: jpInput, releaseDateIntl: intlInput });
      open = false;
    } catch (e) {
      errorMessage = e instanceof Error ? e.message : "Failed to save";
    } finally {
      saving = false;
    }
  }
</script>

<Popover.Root bind:open onOpenChange={handleOpenChange}>
  <Popover.Trigger
    class="flex w-full cursor-pointer flex-col items-center rounded px-1 py-1 transition-colors hover:bg-black/10"
  >
    {@render children()}
  </Popover.Trigger>
  <Popover.Content class="w-64">
    <div class="flex flex-col gap-3">
      {#if title}
        <p class="text-sm font-semibold text-gray-900">{title}</p>
      {/if}

      <div class="flex flex-col gap-1.5">
        <Label for="release-date-jp-input">JP Release Date</Label>
        <Input
          id="release-date-jp-input"
          type="date"
          value={jpInput}
          oninput={(e) => {
            jpInput = e.currentTarget.value;
            applySuggestion();
          }}
        />
      </div>

      <div class="flex flex-col gap-1.5">
        <Label for="release-date-intl-input">Intl Release Date</Label>
        <Input
          id="release-date-intl-input"
          type="date"
          value={intlInput}
          oninput={(e) => {
            intlInput = e.currentTarget.value;
            intlPrefilled = false;
          }}
        />
        {#if intlPrefilled}
          <p class="text-xs text-blue-600">
            Prefilled from an earlier edit with the same JP date
          </p>
        {/if}
      </div>

      <p class="text-xs text-gray-500">Leave a date blank to clear it.</p>

      {#if errorMessage}
        <p class="text-sm text-red-600">{errorMessage}</p>
      {/if}

      <div class="flex justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={saving}
          onclick={() => (open = false)}
        >
          Cancel
        </Button>
        <Button size="sm" disabled={saving} onclick={handleSave}>
          {saving ? "Saving..." : "Save"}
        </Button>
      </div>
    </div>
  </Popover.Content>
</Popover.Root>
