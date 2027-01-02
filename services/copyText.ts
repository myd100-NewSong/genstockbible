let timer: number | undefined;

const showToast = (message: string) => {
  let box = document.getElementById('copy-toast');
  if (!box) {
    box = document.createElement('div');
    box.id = 'copy-toast';
    box.setAttribute('role', 'status');
    box.style.cssText =
      'position:fixed;left:50%;bottom:32px;transform:translateX(-50%);z-index:100;max-width:90vw;' +
      'padding:12px 20px;border-radius:999px;background:#18181B;color:#fff;font-size:14px;font-weight:600;' +
      'text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.25);pointer-events:none';
    document.body.appendChild(box);
  }
  box.textContent = message;
  box.style.display = 'block';
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    box!.style.display = 'none';
  }, 3000);
};

// 복사하고 결과를 화면 아래에 잠깐 보여 줍니다.
export const copyText = async (
  text: string,
  message = '✓ 복사 완료! Flow 입력창에 붙여넣으세요.'
): Promise<void> => {
  try {
    await navigator.clipboard.writeText(text);
    showToast(message);
  } catch (error) {
    showToast('복사하지 못했습니다. 글을 직접 선택해 주세요.');
    throw error;
  }
};
