<template>
  <div ref="componentRef" class="dialog-input-container">
    <div class="dialog-input-wrapper" @click="focusInput">
      <input
        id="dialog-ask-anything-input-ai-input"
        ref="inputRef"
        v-model="inputValue"
        class="dialog-ask-anything-input-ai-input"
        :placeholder="messages.placeholder"
        aria-describedby="dialog-input-ai-disclosure"
        @keydown.enter="handleSubmitQuestion"
      />

      <button
        id="send-message-button-ai-input"
        type="button"
        class="dialog-input-submit"
        :disabled="!inputValue.trim()"
        @click="handleSubmitQuestion"
      >
        <ArrowIcon :color="props.client.theme.ctaTextColor" />
      </button>
    </div>
    <p id="dialog-input-ai-disclosure" class="dialog-input-ai-disclosure">
      {{ messages.aiDisclosure }}
    </p>
  </div>
</template>

<script setup lang="ts">
import {
  DialogEventComponent,
  DialogEventFeature,
} from "@askdialog/dialog-sdk/events";
import { useComponentView } from "../useComponentView";
import type { Dialog } from "@askdialog/dialog-sdk";
import ArrowIcon from "../../icons/ArrowIcon.vue";
import { computed, ref } from "vue";
import { getInputMessages } from "./inputMessages";

interface Props {
  /** The enclosing product block owns the component view when embedded. */
  embedded?: boolean;
  client: Pick<Dialog, "locale" | "theme" | "sendProductMessage">;
  /** @deprecated Ignored: the input always shows the fixed AI text. */
  placeholder?: string;
  productId: string;
  productTitle: string;
  selectedVariantId?: string;
}

const props = defineProps<Props>();
const componentRef = useComponentView(DialogEventFeature.Assistant, () =>
  props.embedded ? undefined : DialogEventComponent.ProductBlock,
);
const inputRef = ref<HTMLInputElement>();
const inputValue = ref("");
const messages = computed(() => getInputMessages(props.client.locale));

const focusInput = () => {
  inputRef.value?.focus();
};

const handleSubmitQuestion = () => {
  const question = inputValue.value;
  if (!question.trim()) {
    return;
  }

  props.client.sendProductMessage({
    productId: props.productId,
    productTitle: props.productTitle,
    selectedVariantId: props.selectedVariantId,
    question: question,
  });
  inputValue.value = "";
};
</script>

<style scoped>
.dialog-input-wrapper {
  position: relative;
  width: 100%;
  height: 50px;
  max-height: 50px;
  padding: 16px 20px;
  border: 1px solid #d9d9d9;
  border-radius: var(
    --dialog-theme-cta-border-type,
    var(--dialog-block-cta-border-type, 24px)
  );
  background: #ffffff;
  display: flex;
  align-items: center;
  box-sizing: border-box;
}

.dialog-input-container {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}

.dialog-ask-anything-input-ai-input {
  outline: unset;
  box-shadow: unset;
  border: unset;
  width: 100%;
  font-size: 16px;
  background: transparent;
  padding-inline-end: 35px;
}

.dialog-input-submit {
  width: 40px;
  height: 40px;
  border-radius: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(
    --dialog-theme-primary-color,
    var(--dialog-block-primary-color)
  );
  position: absolute;
  cursor: pointer;
  top: calc(50% - 20px);
  inset-inline-end: 4px;
  border: unset;
}
.dialog-input-submit:disabled {
  opacity: 0.5;
}

.dialog-input-ai-disclosure {
  margin: 0;
  font-size: 12px;
  line-height: 1.4;
  font-family: var(--dialog-theme-font-family, var(--dialog-block-font-family));
  color: var(
    --dialog-theme-description-color,
    var(--dialog-block-description-color, #6b6b6b)
  );
}
</style>
