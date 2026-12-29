// showModal() on a dialog that is already open throws InvalidStateError in
// engines that predate the HTML spec change (and always for a non-modal open
// dialog). Effects can re-run while the dialog is open, so open it only once.

export interface ModalDialog {
  open: boolean;
  showModal(): void;
}

export function showModalOnce(dialog: ModalDialog | null | undefined): boolean {
  if (!dialog || dialog.open) return false;
  dialog.showModal();
  return true;
}
