// @vitest-environment jsdom
import '../chat/testing/setup.ts';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { KIAMBU, SANTOS } from '../chat/testing/fixtures.ts';
import { renderWithServices } from '../chat/testing/render.tsx';
import { createFakeServices } from '../testing/fakeServices.ts';
import { useExportData } from './ExportData.tsx';

/** A button of the hook's, as History's header and the Export card each draw theirs. */
function Harness() {
  const { working, start, dialog } = useExportData();
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <>
      <button type="button" aria-disabled={working || undefined} onClick={(event) => void start(event.currentTarget).then(setFailed)}>
        Export
      </button>
      {failed ? <p>{failed}</p> : null}
      {dialog}
    </>
  );
}

function stubDownloads() {
  const createObjectURL = vi.fn((_blob: Blob) => 'blob:x');
  Object.defineProperty(URL, 'createObjectURL', { value: createObjectURL, configurable: true });
  Object.defineProperty(URL, 'revokeObjectURL', { value: vi.fn(), configurable: true });
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  return { createObjectURL, click };
}

afterEach(() => {
  delete (URL as { createObjectURL?: unknown }).createObjectURL;
  delete (URL as { revokeObjectURL?: unknown }).revokeObjectURL;
  // An own execCommand a test put on the document; jsdom's own stays on its prototype.
  delete (document as { execCommand?: unknown }).execCommand;
  vi.unstubAllGlobals();
});

describe('useExportData (D244)', () => {
  it('resolves with nothing to say once the dialog is open, and the dialog closes on Done', async () => {
    stubDownloads();
    renderWithServices(<Harness />, createFakeServices({ storage: { bags: [SANTOS, KIAMBU] } }));
    await userEvent.click(screen.getByRole('button', { name: 'Export' }));
    const dialog = await screen.findByRole('dialog', { name: 'Your CafAI data' });
    expect(JSON.parse((within(dialog).getByRole('textbox', { name: 'Exported data' }) as HTMLTextAreaElement).value)).toMatchObject({
      format: 'cafai-export',
      bags: [SANTOS, KIAMBU],
    });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('resolves with what went wrong, and opens no dialog', async () => {
    const services = createFakeServices();
    vi.spyOn(services.storage.porter, 'exportAll').mockRejectedValue(new Error('Quota exceeded'));
    renderWithServices(<Harness />, services);
    await userEvent.click(screen.getByRole('button', { name: 'Export' }));
    expect(await screen.findByText('Export failed: Quota exceeded')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Export' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Export' })).toHaveFocus();
  });

  it('gives the focus to the button on a tap (WebKit does not), keeps it while the data is gathered and takes one start at a time', async () => {
    stubDownloads();
    const services = createFakeServices();
    const data = await services.storage.porter.exportAll();
    let finish: (value: typeof data) => void = () => {};
    const exportAll = vi.spyOn(services.storage.porter, 'exportAll').mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    renderWithServices(<Harness />, services);
    const button = screen.getByRole('button', { name: 'Export' });
    // A click alone, as a tap in WebKit: the button does not take the focus.
    button.click();
    await waitFor(() => expect(button).toHaveAttribute('aria-disabled', 'true'));
    expect(button).toHaveFocus();
    button.click();
    expect(exportAll).toHaveBeenCalledTimes(1);
    finish(data);
    await screen.findByRole('dialog', { name: 'Your CafAI data' });
  });

  for (const how of ['Escape', 'Done', 'backdrop'] as const) {
    it(`gives the focus back to the button when the dialog closes by ${how}`, async () => {
      stubDownloads();
      renderWithServices(<Harness />, createFakeServices());
      const button = screen.getByRole('button', { name: 'Export' });
      button.focus();
      await userEvent.keyboard('{Enter}');
      const dialog = await screen.findByRole('dialog', { name: 'Your CafAI data' });
      if (how === 'Escape') await userEvent.keyboard('{Escape}');
      else if (how === 'Done') await userEvent.click(within(dialog).getByRole('button', { name: 'Done' }));
      else await userEvent.click(document.querySelector('.MuiDialog-container')!);
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(button).toHaveFocus();
    });
  }

  it("offers the download again from the dialog inside Decaid, and says so once it went", async () => {
    const { click } = stubDownloads();
    renderWithServices(<Harness />, createFakeServices({ insideDecaid: true }));
    await userEvent.click(screen.getByRole('button', { name: 'Export' }));
    const dialog = await screen.findByRole('dialog', { name: 'Your CafAI data' });
    expect(click).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Download file' }));
    expect(click).toHaveBeenCalledTimes(1);
    expect(within(dialog).getByText(/^Saved as cafai-export-\d{4}-\d{2}-\d{2}\.json/)).toBeInTheDocument();
  });

  it('says how to copy by hand when copying fails', async () => {
    stubDownloads();
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: vi.fn(async () => Promise.reject(new Error('Denied'))) } });
    // The select-and-copy fallback is refused too.
    Object.defineProperty(document, 'execCommand', { value: vi.fn(() => false), configurable: true });
    renderWithServices(<Harness />, createFakeServices());
    await userEvent.click(screen.getByRole('button', { name: 'Export' }));
    const dialog = await screen.findByRole('dialog', { name: 'Your CafAI data' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Copy' }));
    expect(await within(dialog).findByText('Copying failed. Tap the text, select all, then copy.')).toBeInTheDocument();
  });
});
