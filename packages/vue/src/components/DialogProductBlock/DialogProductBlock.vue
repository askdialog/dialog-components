<template>
  <div
    v-if="client"
    id="dialog-instant"
    ref="componentRef"
    :style="blockStyle(client.theme)"
    class="dialog-block-container"
    :dir="direction"
  >
    <DialogBlockHeader :title="assistantName" :description="description" />
    <DialogBlockSuggestionsContainer
      :client="client"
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
      :client="client"
      :placeholder="inputPlaceholder"
      :product-id="props.productId"
      :product-title="props.productTitle"
      :selected-variant-id="props?.selectedVariantId"
    />
    <DialogAskSomethingElse
      v-else
      :client="client"
      :questions="suggestionData?.questions"
      :disabled="isFetchingSuggestions"
      :product-id="props.productId"
      :product-title="props.productTitle"
      :selected-variant-id="props.selectedVariantId"
    />
  </div>
</template>

<script setup lang="ts">
import {
  DialogEventComponent,
  DialogEventFeature,
} from "@askdialog/dialog-sdk/events";
import { useComponentView } from "../useComponentView";
import {
  addAuditCapability,
  type Dialog,
  registerDialogInstallation,
  resolveTextDirection,
  type Suggestion,
} from "@askdialog/dialog-sdk";
import DialogAskSomethingElse from "./DialogAskSomethingElse.vue";
import DialogBlockHeader from "./DialogBlockHeader.vue";
import DialogBlockSuggestionsContainer from "./DialogBlockSuggestionsContainer.vue";
import DialogInput from "./DialogInput.vue";
import { computed, onMounted, ref, shallowRef, watch } from "vue";

import {
  blockStyle,
  requestQuestions,
  shownQuestions,
} from "@askdialog/dialog-sdk/product-block";

// Keep declarations consumable with SDK peers that predate createDialog.
type BlockClient = Pick<
  Dialog,
  | "locale"
  | "theme"
  | "getSuggestions"
  | "sendProductMessage"
  | "openAssistantWithSuggestions"
>;

interface Props {
  client: Dialog | { readonly productBlock: BlockClient | undefined };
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
  if (!client.value) return;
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
const suggestionData = shallowRef<Suggestion>();
const client = computed(() =>
  "getSuggestions" in props.client ? props.client : props.client.productBlock,
);

const assistantName = computed(() => {
  return isFetchingSuggestions.value ? "" : suggestionData.value?.assistantName;
});
const description = computed(() => {
  return isFetchingSuggestions.value ? "" : suggestionData.value?.description;
});
const blockQuestions = computed(() => shownQuestions(suggestionData.value));
const inputPlaceholder = computed(() => {
  return isFetchingSuggestions.value
    ? ""
    : suggestionData.value?.inputPlaceholder;
});

const direction = computed(() => resolveTextDirection(client.value?.locale));

watch(
  [client, () => props.productId, () => client.value?.locale],
  ([current, productId], _, onCleanup) => {
    isFetchingSuggestions.value = true;
    suggestionData.value = undefined;
    if (!current) return;
    onCleanup(
      requestQuestions(current, productId, (data) => {
        suggestionData.value = data;
        isFetchingSuggestions.value = false;
      }),
    );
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
