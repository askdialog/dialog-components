<template>
  <ThemeProvider :theme="props.client.theme">
    <div
      id="dialog-instant"
      ref="componentRef"
      class="dialog-block-container"
      :dir="direction"
    >
      <DialogBlockHeader :title="assistantName" :description="description" />
      <DialogBlockSuggestionsContainer
        :client="props.client"
        :questions="blockQuestions"
        :recommendation-id="suggestionData?.recommendationId"
        :is-loading="isFetchingSuggestions"
        :product-id="props.productId"
        :product-title="props.productTitle"
        :selected-variant-id="props?.selectedVariantId"
      />
      <DialogInput
        v-if="props.enableInput"
        embedded
        :client="props.client"
        :placeholder="inputPlaceholder"
        :product-id="props.productId"
        :product-title="props.productTitle"
        :selected-variant-id="props?.selectedVariantId"
      />
      <DialogAskSomethingElse
        v-else
        :client="props.client"
        :questions="suggestionData?.questions"
        :disabled="isFetchingSuggestions"
        :product-id="props.productId"
        :product-title="props.productTitle"
        :selected-variant-id="props.selectedVariantId"
      />
    </div>
  </ThemeProvider>
</template>

<script setup lang="ts">
import {
  DialogEventComponent,
  DialogEventFeature,
} from "@askdialog/dialog-sdk/events";
import { useComponentView } from "../useComponentView";
import {
  addAuditCapability,
  Dialog,
  registerDialogInstallation,
  resolveTextDirection,
  type Suggestion,
} from "@askdialog/dialog-sdk";
import DialogAskSomethingElse from "./DialogAskSomethingElse.vue";
import DialogBlockHeader from "./DialogBlockHeader.vue";
import DialogBlockSuggestionsContainer from "./DialogBlockSuggestionsContainer.vue";
import DialogInput from "./DialogInput.vue";
import ThemeProvider from "./ThemeProvider.vue";
import { computed, onMounted, ref, watch } from "vue";

// Shown when the route does not say how many questions the organization shows.
const DEFAULT_SHOWN_COUNT = 2;
const PANEL_QUESTIONS_LIMIT = 5;

interface Props {
  client: Dialog;
  productId: string;
  productTitle: string;
  selectedVariantId?: string;
  /** @deprecated Use the default "Ask something else" button. */
  enableInput?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  enableInput: false,
  selectedVariantId: undefined,
});

const componentRef = useComponentView(
  DialogEventFeature.Assistant,
  () => DialogEventComponent.ProductBlock,
);
onMounted(() => {
  registerDialogInstallation({
    method: "vue",
    version:
      typeof __DIALOG_VUE_VERSION__ === "undefined"
        ? undefined
        : __DIALOG_VUE_VERSION__,
  });
  addAuditCapability("pdp-block");
});
const isFetchingSuggestions = ref(true);
const suggestionData = ref<Suggestion | undefined>(undefined);
const fetchSequence = ref(0);

const assistantName = computed(() => {
  return isFetchingSuggestions.value ? "" : suggestionData.value?.assistantName;
});
const description = computed(() => {
  return isFetchingSuggestions.value ? "" : suggestionData.value?.description;
});
// The organization's count, never more than the questions received.
const blockQuestions = computed(() =>
  suggestionData.value?.questions?.slice(
    0,
    suggestionData.value.shownCount ?? DEFAULT_SHOWN_COUNT,
  ),
);
const inputPlaceholder = computed(() => {
  return isFetchingSuggestions.value
    ? ""
    : suggestionData.value?.inputPlaceholder;
});

const direction = computed(() =>
  resolveTextDirection(
    props.client.getLocalizationInformations()?.languageCode,
  ),
);

const handleFetchingSuggestions = async () => {
  const sequence = ++fetchSequence.value;
  isFetchingSuggestions.value = true;
  suggestionData.value = undefined;
  try {
    const suggestion = await props.client.getSuggestions(props.productId, {
      limit: PANEL_QUESTIONS_LIMIT,
    });
    if (sequence === fetchSequence.value) {
      suggestionData.value = suggestion;
    }
  } catch (error) {
    console.error("error", error);
  } finally {
    if (sequence === fetchSequence.value) {
      isFetchingSuggestions.value = false;
    }
  }
};

watch(
  () => [props.client, props.productId] as const,
  () => {
    void handleFetchingSuggestions();
  },
  { immediate: true },
);
</script>

<style scoped>
.dialog-block-container {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  align-items: flex-start;
  padding: 24px 0;
  width: fit-content;
  gap: 24px;
}
.dialog-block-container > * {
  box-sizing: border-box;
}
</style>
