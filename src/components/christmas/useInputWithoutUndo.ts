import { useEffect, type RefObject } from 'react';

/**
 * On an iPhone, a shake after typing opens the "Undo Typing" alert. That alert would cover the jar.
 * This hook writes each change to the field itself, so iOS has no typing to undo.
 */
export function useInputWithoutUndo(ref: RefObject<HTMLInputElement | null>, onChange: (value: string) => void, active: boolean) {
  useEffect(() => {
    const input = ref.current;
    if (!input || !active) return;

    const onBeforeInput = (event: InputEvent) => {
      if (!event.cancelable || event.isComposing) return;
      let start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? start;
      let added = '';

      if (event.inputType.startsWith('delete')) {
        if (start === end) {
          const before = input.value.slice(0, start);
          if (event.inputType === 'deleteWordBackward') start = before.replace(/\S+\s*$/, '').length;
          else if (event.inputType === 'deleteSoftLineBackward') start = 0;
          else if (event.inputType === 'deleteContentBackward') start -= [...before].at(-1)?.length ?? 0;
          else return;
        }
      } else if (['insertText', 'insertReplacementText', 'insertFromPaste'].includes(event.inputType)) {
        const text = event.data ?? event.dataTransfer?.getData('text/plain');
        if (text == null) return;
        // A keyboard suggestion replaces the word before the cursor.
        if (event.inputType === 'insertReplacementText' && start === end) {
          start = input.value.slice(0, start).replace(/\S+$/, '').length;
        }
        added = text.replace(/\s+/g, ' ');
      } else {
        return;
      }

      event.preventDefault();
      const room = input.maxLength < 0 ? Infinity : input.maxLength - (input.value.length - (end - start));
      input.setRangeText(added.slice(0, Math.max(0, room)), start, end, 'end');
      onChange(input.value);
    };

    input.addEventListener('beforeinput', onBeforeInput);
    return () => input.removeEventListener('beforeinput', onBeforeInput);
  }, [active, onChange, ref]);
}
