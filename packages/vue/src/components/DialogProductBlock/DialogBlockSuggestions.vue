<template>
  <button
    v-for="(question, index) in props.questions"
    :key="question.question"
    :ref="(button) => setButton(button, index)"
    class="dialog-block-suggestions-item"
    type="button"
    @click="selectQuestion(props, index)"
  >
    <AiStarsIcon
      class="dialog-block-suggestions-item-icon"
      :color="props.client.theme.primaryColor"
    />
    <span class="dialog-block-suggestions-item-label">
      {{ question.question }}
    </span>
  </button>
</template>

<script setup lang="ts">
import type { Dialog, Suggestion } from "@askdialog/dialog-sdk";
import {
  observeQuestions,
  selectQuestion,
} from "@askdialog/dialog-sdk/product-block";
import { onBeforeUnmount, onMounted, watch } from "vue";
import AiStarsIcon from "../../icons/AiStarsIcon.vue";

const props = defineProps<{
  client: Pick<Dialog, "locale" | "theme" | "sendProductMessage">;
  questions: Suggestion["questions"];
  recommendationId?: Suggestion["recommendationId"];
  productId: string;
  productTitle: string;
  selectedVariantId?: string;
}>();

const buttons: (Element | null)[] = [];
const setButton = (button: unknown, index: number) => {
  buttons[index] = button instanceof Element ? button : null;
};

let disconnect: (() => void) | undefined;

const observe = () => {
  disconnect?.();
  disconnect = observeQuestions(props, buttons);
};

onMounted(observe);
watch(
  () =>
    [
      props.client,
      props.productId,
      props.recommendationId,
      props.questions,
    ] as const,
  observe,
  { flush: "post" },
);
onBeforeUnmount(() => disconnect?.());
</script>

<style scoped>
.dialog-block-suggestions-item {
  border-radius: 18px;
  background-color: #f1f1f1;
  border: none;
  outline: none;
  padding: 12px 16px;
  width: fit-content;
  cursor: pointer;
  display: flex;
  justify-content: flex-start;
  background-color: white;
  align-items: center;
  gap: 8px;
  border: 1px solid #dddce2;
  border-radius: 24px;
}
.dialog-block-suggestions-item:hover {
  transform: scale(1.01);
}
.dialog-block-suggestions-item-label {
  color: var(
    --dialog-theme-content-color,
    var(--dialog-block-content-color, #575665)
  );
  font-size: var(
    --dialog-theme-content-font-size,
    var(--dialog-block-content-font-size, 14px)
  );
  font-weight: 500;
  text-align: start;
  flex: 1;
}
.dialog-block-suggestions-item-icon {
  path {
    stroke: var(
      --dialog-theme-primary-color,
      var(--dialog-block-primary-color)
    );
  }
}
</style>
