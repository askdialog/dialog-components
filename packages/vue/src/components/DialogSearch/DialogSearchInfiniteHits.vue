<script setup lang="ts">
import {
  formatSearchPrice,
  resolveSearchPanelVariables,
  safeHref,
  type SearchController,
  type Theme,
} from "@askdialog/dialog-sdk";
import {
  DialogEventComponent,
  DialogEventFeature,
} from "@askdialog/dialog-sdk/events";
import { useComponentView } from "../useComponentView";
import { useInfiniteHits, useSearchBox } from "./searchHooks";
import "./DialogSearchControls.css";
const props = defineProps<{
  controller: SearchController;
  theme?: Theme;
  errorLabel?: string;
}>();
const [state, connector] = useInfiniteHits(props.controller);
const [box] = useSearchBox(props.controller);
const { texts, language, surface } = props.controller.getSnapshot().context;
const componentRef = useComponentView(DialogEventFeature.Search, () =>
  box.value.status !== "idle" && surface === "search_page"
    ? DialogEventComponent.SearchPage
    : undefined,
);
</script>
<template>
  <section
    ref="componentRef"
    class="dialog-search-controls"
    :style="resolveSearchPanelVariables(theme)"
    :aria-label="texts.productsLabel"
    :aria-busy="box.status === 'loading'"
  >
    <button
      v-if="!state.isFirstPage"
      type="button"
      :disabled="state.loadingPrevious"
      @click="connector.showPrevious()"
    >
      {{ texts.seePrevious(state.nbHitsBefore) }}
    </button>
    <ul class="dialog-search-infinite-list">
      <li
        v-for="(entry, index) in state.hits"
        :key="`${entry.hit.objectID}-${index}`"
      >
        <slot name="hit" :entry="entry" :index="index">
          <component
            :is="
              (
                entry.display === undefined
                  ? safeHref(entry.hit.url)
                  : entry.display.href
              )
                ? 'a'
                : 'span'
            "
            :href="
              entry.display === undefined
                ? safeHref(entry.hit.url)
                : entry.display.href
            "
          >
            <img
              v-if="
                entry.display?.image?.url ??
                (entry.display === undefined
                  ? safeHref(entry.hit.product_image ?? entry.hit.image)
                  : undefined)
              "
              :src="
                entry.display?.image?.url ??
                safeHref(entry.hit.product_image ?? entry.hit.image)
              "
              alt=""
              loading="lazy"
            />
            <span>{{ entry.display?.title ?? entry.hit.title }}</span
            ><span>{{
              entry.display?.price ?? formatSearchPrice(entry.hit, language)
            }}</span>
          </component></slot
        >
      </li>
    </ul>
    <p v-if="box.status === 'loading'" role="status">
      {{ texts.searching(box.query) }}
    </p>
    <p v-if="box.status === 'empty'" role="status">{{ texts.noResults }}</p>
    <div v-if="box.status === 'error'">
      <p role="alert">{{ errorLabel ?? "Search could not be loaded." }}</p>
      <button
        type="button"
        @click="state.failedMore ? connector.retryMore() : controller.retry()"
      >
        {{ texts.retry }}
      </button>
    </div>
    <button
      v-else-if="!state.isLastPage"
      type="button"
      :disabled="state.loadingMore"
      @click="connector.showMore()"
    >
      {{ texts.seeMore(state.nbHitsAfter ?? 0) }}
    </button>
  </section>
</template>
