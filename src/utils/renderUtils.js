// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

import { PAGE_LAYOUTS, PAGE_SIZES, TRIM_SIZE_PRESETS, trimPresetLabel, ptToMm } from '../constants';
import { largestPresetFitting, layoutCellSize } from './autoFit.js';
import { handleSewingMarksCheckboxState } from './clickHandlers.js';

export function renderPageCount(book) {
  const pageCount = document.getElementById('page_count');
  if (book.sourcePageCount && book.pagecount !== book.sourcePageCount) {
    pageCount.innerText = `${book.pagecount} of ${book.sourcePageCount}`;
    return;
  }

  pageCount.innerText = book.pagecount;
}

export function renderInfoBox(book) {
  const totalSheets = document.getElementById('total_sheets');
  const sigCount = document.getElementById('sig_count');
  const sigArrange = document.getElementById('sig_arrange');
  const totalPages = document.getElementById('total_pages');

  if (book.book == null || book.book == undefined) return;

  const outputPages = book.book.pagelistdetails.reduce((acc, list) => {
    list.forEach((sublist) => (acc += sublist.length ? sublist.length : 1));
    return acc;
  }, 0);

  totalSheets.innerText = book.book.sheets;
  sigCount.innerText = book.book.sigconfig.length;
  sigArrange.innerText = book.book.sigconfig.join(', ');
  totalPages.innerText = outputPages;
}

/**
 * Expects a data object describing the overall page layout info:
 *
 */
const round = (n) => Math.round(n * 100) / 100;

/**
 * Draws the finished page inside the layout cell, so the asymmetry of the
 * offsets can be read at a glance: the trim box sits hard against the spine,
 * which is why there is more waste at the fore edge than at the binding.
 *
 * @param {object|null} autoFit - the result from Book.applyAutoFitPadding
 * @param {[number, number]} cell - layout cell, in pt
 * @param {number} scale - preview px per pt
 */
function renderTrimBoxPreview(autoFit, cell, scale) {
  const box = document.getElementById('trim_box_layout_preview');
  const legend = document.getElementById('trim_box_legend');
  const trim = autoFit && autoFit.trim;

  if (!trim) {
    box.style.display = 'none';
    legend.style.display = 'none';
    return;
  }

  const [trimW, trimH] = trim;
  box.style.display = 'block';
  box.style.width = `${trimW * scale}px`;
  box.style.height = `${trimH * scale}px`;
  // Flush to the spine horizontally - a fold cannot be cut - and centred
  // vertically, head and tail losing the same amount.
  box.style.margin = `${((cell[1] - trimH) / 2) * scale}px 0px`;

  legend.style.display = 'block';
  document.getElementById('trim_box_dimensions').innerText =
    `${ptToMm(trimW).toFixed(1)} x ${ptToMm(trimH).toFixed(1)} mm`;
  document.getElementById('trim_box_waste').innerText =
    `${ptToMm(cell[0] - trimW).toFixed(1)} mm at the fore edge, ` +
    `${ptToMm((cell[1] - trimH) / 2).toFixed(1)} mm at head and tail`;
}

export function updatePageLayoutInfo(info) {
  document.getElementById('show_layout_info').style.display = 'flex';
  console.log('So much info from updatePageLayoutInfo: ', info);
  const needsRotation =
    info.dimensions.layout.rotations[0] == -90 ||
    info.dimensions.layout.rotations[0] == 90 ||
    info.dimensions.layout.rotations[0][0] == -90 ||
    info.dimensions.layout.rotations[0][0] == 90;
  //   Paper size: ${info.papersize[0]}, ${info.papersize[1]}<BR>
  const paperDims = info.dimensions.layoutCell;
  const pdfDims = [info.dimensions.xPdfWidthFunc(), info.dimensions.yPdfHeightFunc()];

  const scale = Math.min(
    Math.min(250 / paperDims[0], 250 / paperDims[1]),
    Math.min(250 / pdfDims[0], 250 / pdfDims[1])
  );

  let dims = [paperDims[0] * scale, paperDims[1] * scale];
  let displayDiv = document.getElementById('grid_layout_preview'); // blue box
  displayDiv.style.width = `${dims[0]}px`;
  displayDiv.style.height = `${dims[1]}px`;

  dims = [pdfDims[0] * scale, pdfDims[1] * scale];
  displayDiv = document.getElementById('pdf_on_page_layout_preview'); // orange box
  displayDiv.style.width = `${dims[0]}px`;
  displayDiv.style.height = `${dims[1]}px`;

  dims = [info.dimensions.xBindingShiftFunc() * scale, info.dimensions.yTopShiftFunc() * scale];
  displayDiv.style.margin = `${dims[1]}px ${dims[0]}px`;

  document.getElementById('page_grid_layout').innerText =
    `${info.dimensions.layout.rows} rows x ${info.dimensions.layout.cols} cols`;
  document.getElementById('page_grid_dimensions').innerText =
    `${round(paperDims[0])}, ${round(paperDims[1])}`;
  // With auto-fit on, the managed pages have been cropped to the measured ink
  // box, so "Source" would be a lie: this is the content, not the page it came
  // from. The orange box in the diagram is this rectangle.
  const autoFit = info.autoFit;
  document.getElementById('pdf_source_label').innerText = autoFit ? 'Measured ink:' : 'Source:';
  document.getElementById('pdf_source_dimensions').innerText =
    `${round(info.cropbox.width)}, ${round(info.cropbox.height)}`;

  renderTrimBoxPreview(autoFit, paperDims, scale);
  document.getElementById('pdf_page_dimensions').innerText =
    `${pdfDims[0].toFixed(2)}, ${pdfDims[1].toFixed(2)}`;
  document.getElementById('pdf_offset_dimensions').innerHTML = `
  ${info.dimensions.xBindingShiftFunc().toFixed(2)} from spine <BR>
  ${info.dimensions.yTopShiftFunc().toFixed(2)} from top <BR>
  ${info.dimensions.xForeEdgeShiftFunc().toFixed(2)} from fore edge <BR>
  ${info.dimensions.yBottomShiftFunc().toFixed(2)} from bottom
  `;
  document.getElementById('pdf_scale_dimensions').innerText =
    `${info.dimensions.pdfScale[0].toFixed(2)}, ${info.dimensions.pdfScale[1].toFixed(2)}`;
  document.getElementById('pdf_page_rotation_info').innerText = `${needsRotation}`;
}
/**
 * Expects a data object describing the overall page layout info:
 *
 */
export function updatePaperSelectOptionsUnits() {
  const paperList = document.getElementById('paper_size');
  const paperListUnit = document.getElementById('paper_size_unit').value;
  for (const option of Array.from(paperList.children)) {
    const paperName = option.value;
    const paper = PAGE_SIZES[paperName];
    let label = `${paperName} (${paper[0]} x ${paper[1]} pt)`;
    // conversion values from Google default converter
    if (paperListUnit == 'in') {
      label = `${paperName} (${(paper[0] * 0.0138889).toFixed(1)} x ${(paper[1] * 0.0138889).toFixed(1)} inches)`;
    } else if (paperListUnit == 'cm') {
      label = `${paperName} (${(paper[0] * 0.0352778).toFixed(2)} x ${(paper[1] * 0.0352778).toFixed(2)} cm)`;
    }
    option.setAttribute('label', label);
  }
}
export function updateAddOrRemoveCustomPaperOption() {
  const width = document.getElementById('paper_size_custom_width').value;
  const height = document.getElementById('paper_size_custom_height').value;
  const paperList = document.getElementById('paper_size');
  const validDimensions = width.length > 0 && height.length > 0 && !isNaN(width) && !isNaN(height);
  const customOpt = paperList.children.namedItem('CUSTOM');
  if (customOpt == null && !validDimensions) {
    // No custom option, no valid custom settings
  } else if (customOpt != null && !validDimensions) {
    // Need to remove custom option because no valid custom settings
    customOpt.remove();
  } else if (customOpt == null) {
    // no option but valid settings!
    const opt = document.createElement('option');
    opt.setAttribute('value', 'CUSTOM');
    opt.setAttribute('name', 'CUSTOM');
    PAGE_SIZES.CUSTOM = [Number(width), Number(height)];
    paperList.appendChild(opt);
  } else {
    // valid option, valid dimensions -- lets just make sure they're up to date
    PAGE_SIZES.CUSTOM = [Number(width), Number(height)];
  }
}
export function renderPaperSelectOptions() {
  const paperList = document.getElementById('paper_size');
  //   const maxLength = Math.max(
  //     Object.keys(PAGE_SIZES).map((s) => {
  //       s.length;
  //     })
  //   );
  Object.keys(PAGE_SIZES).forEach((key) => {
    const opt = document.createElement('option');
    opt.setAttribute('value', key);
    opt.setAttribute('name', key);
    if (key == 'A4') {
      opt.setAttribute('selected', true);
    }
    opt.innerText = key;
    paperList.appendChild(opt);
  });
  updatePaperSelectOptionsUnits();
}

export function renderWacky() {
  const isWacky =
    document.getElementById('a9_3_3_4').checked ||
    document.getElementById('a10_6_10s').checked ||
    document.getElementById('a_3_6s').checked ||
    document.getElementById('a_4_8s').checked ||
    document.getElementById('A7_2_16s').checked ||
    document.getElementById('1_3rd').checked;
  console.log('Is a wacky layout? ', isWacky);
  ['book_size', 'auto_fit_section'].forEach((id) => {
    const section = document.getElementById(id);
    section.querySelectorAll('input, button').forEach((x) => {
      x.disabled = isWacky;
    });
    section.style.opacity = isWacky ? 0.3 : 1.0;
  });
}

/**
 * Opens every collapsed `details` an element is nested in, so it is actually on
 * screen rather than merely present in the DOM.
 *
 * @param {Element|null} el
 */
function revealElement(el) {
  for (let node = el; node; node = node.parentElement) {
    if (node.tagName === 'DETAILS') node.open = true;
  }
}

/** Writes a preset's dimensions into the trim size inputs. */
function applyTrimPreset(key) {
  const preset = TRIM_SIZE_PRESETS[key];
  if (!preset) return;
  document.getElementById('trim_size_unit').value = 'mm';
  document.getElementById('trim_size_width').value = preset.width;
  document.getElementById('trim_size_height').value = preset.height;
}

/**
 * Keeps the finished size in step with the paper and fold.
 *
 * Choosing a sheet already decides what book can come off it, so picking B5
 * means a B6 book and there is no reason to make anyone look that up. The cell
 * is what actually constrains it, so this follows the fold too: A6 comes off
 * A5 folded once or A4 folded twice.
 *
 * A Custom size is left alone - it was typed deliberately.
 *
 * @param {string} changedName - the `name` of the field the user just changed
 */
export function syncTrimSizeToSelection(changedName) {
  const presetEl = document.getElementById('trim_size_preset');

  if (changedName === 'trim_size_preset') {
    applyTrimPreset(presetEl.value);
    return;
  }
  if (!['paper_size', 'pagelayout', 'paper_rotation_90'].includes(changedName)) return;
  if (presetEl.value === 'CUSTOM') return;

  const paper = PAGE_SIZES[document.getElementById('paper_size').value];
  const layout = PAGE_LAYOUTS[document.getElementById('pagelayout').value];
  if (!paper || !layout) return;
  const rotated = document.querySelector("input[name='paper_rotation_90']").checked;
  const sheet = rotated ? [paper[1], paper[0]] : paper;

  const key = largestPresetFitting(layoutCellSize(sheet, layout), TRIM_SIZE_PRESETS);
  // Nothing fits: leave the choice as it is and let the report explain why.
  if (!key) return;
  presetEl.value = key;
  applyTrimPreset(key);
}

export function renderTrimSizeOptions() {
  const list = document.getElementById('trim_size_preset');
  Object.entries(TRIM_SIZE_PRESETS).forEach(([key, preset]) => {
    const opt = document.createElement('option');
    opt.setAttribute('value', key);
    opt.setAttribute('name', key);
    opt.innerText = trimPresetLabel(preset);
    list.appendChild(opt);
  });
  const custom = document.createElement('option');
  custom.setAttribute('value', 'CUSTOM');
  custom.setAttribute('name', 'CUSTOM');
  custom.innerText = 'Custom';
  list.appendChild(custom);
}

/**
 * Shows a spinner while the source PDF is being measured. Measuring can take a
 * few seconds on a long book, and it blocks the preview behind it, so it needs
 * to be visible rather than looking like the app has stalled.
 *
 * @param {number} [done] - pages measured so far
 * @param {number} [total] - pages that will be measured
 */
export function renderAutoFitMeasuring(done, total) {
  // The user may have only just ticked the box, in which case the section that
  // holds the report is still hidden.
  document.getElementById('auto_fit_details').style.display = 'block';

  const button = document.getElementById('measure_ink');
  button.disabled = true;
  button.innerText = 'Measuring...';

  const progress = total ? ` page ${done} of ${total}` : '';
  document.getElementById('auto_fit_report').innerHTML =
    `<div class="measuring"><span class="spinner"></span>` +
    `<span>Measuring the source PDF's margins${progress}...</span></div>`;
}

/**
 * Greys out the manual margin inputs while auto-fit owns them, and shows what was
 * measured and what it worked out to.
 *
 * @param { import("../book").Book } book
 * @param {object} info - the object returned by Book.createpages()
 */
export function renderAutoFit(book, info) {
  const enabled = book.autoFit.enabled;
  const report = document.getElementById('auto_fit_report');
  document.getElementById('auto_fit_details').style.display = enabled ? 'block' : 'none';

  // readOnly rather than disabled: a disabled input drops out of the FormData, which
  // would quietly wipe the user's hand-set margins.
  // Only lock the manual margins once auto-fit is actually driving them; while a
  // measurement is still pending they are what gets used.
  const owned = enabled && Boolean(info && info.autoFit && info.autoFit.padding);
  [
    'main_fore_edge_padding_pt',
    'binding_edge_padding_pt',
    'top_edge_padding_pt',
    'bottom_edge_padding_pt',
  ].forEach((name) => {
    const el = document.querySelector(`input[name="${name}"]`);
    el.readOnly = owned;
    el.style.opacity = owned ? 0.6 : 1.0;
  });

  const result = info && info.autoFit;
  const bounds = info && info.inkBounds;

  const button = document.getElementById('measure_ink');
  button.disabled = !enabled || !book.inputpdf;
  button.innerText = bounds ? 'Measure again' : 'Measure source PDF';

  if (!enabled) {
    report.innerHTML = '';
    return;
  }

  // The single most useful number here: a finished page can never be larger than
  // the cell it is cut from, and getting that wrong is the easiest mistake to
  // make, so state it whether or not anything has been measured yet.
  const cell = layoutCellSize(book.papersize, book.page_layout);
  const cellLine =
    `<div class="small mb-1">Layout cell: <b>${ptToMm(cell[0]).toFixed(0)} x ` +
    `${ptToMm(cell[1]).toFixed(0)} mm</b> &mdash; ${book.page_layout.per_sheet / 2} pages per ` +
    `sheet side, so the finished size must be smaller than this.</div>`;

  if (!bounds) {
    // Measuring is deliberately on demand, so an un-measured document is the
    // normal starting state rather than a failure. Say which of the two it is.
    if (!book.inputpdf) {
      report.innerHTML = `${cellLine}Load a PDF, then press <b>Measure source PDF</b>.`;
    } else if (book.measurementFailed) {
      report.innerHTML =
        `${
          cellLine
        }<span class="flash attention">No ink found in this PDF, so there is nothing to ` +
        `measure. Auto-fit is inactive and the margins above still apply.</span>`;
    } else {
      report.innerHTML =
        `${cellLine}Press <b>Measure source PDF</b> to read this document&rsquo;s margins. ` +
        `Until then the margins above are used as they are.`;
    }
    return;
  }

  // A failed auto-fit leaves the manual margins in force, which is easy to miss,
  // so say so loudly rather than showing a measurement that wasn't applied.
  if (result && result.error) {
    let html =
      `<div class="flash attention"><b>Auto-fit is not applied.</b><br />` +
      `${escapeHtml(result.error)}</div>`;
    if (result.suggestions && result.suggestions.length > 0) {
      const rows = result.suggestions
        .map(
          (s) =>
            `<li>${s.paper}${s.rotated ? ' rotated 90&deg;' : ''}, ${s.layout} ` +
            `&rarr; cell of ${ptToMm(s.cell[0]).toFixed(0)} x ${ptToMm(s.cell[1]).toFixed(0)} mm</li>`
        )
        .join('');
      html += `<div class="small">Sheet and layout combinations that would work:<ul>${rows}</ul></div>`;
    }
    report.innerHTML = cellLine + html;
    return;
  }

  // The four inputs show what auto-fit derived, so the numbers stay visible (and
  // survive as a starting point if auto-fit is switched back off).
  if (result && result.padding) {
    const p = result.padding;
    document.querySelector('input[name="main_fore_edge_padding_pt"]').value =
      p.fore_edge.toFixed(2);
    document.querySelector('input[name="binding_edge_padding_pt"]').value = p.binding.toFixed(2);
    document.querySelector('input[name="top_edge_padding_pt"]').value = p.top.toFixed(2);
    document.querySelector('input[name="bottom_edge_padding_pt"]').value = p.bottom.toFixed(2);
  }

  const mm = (pt) => `${ptToMm(pt).toFixed(1)} mm`;
  const box = bounds.box;
  const sampled = `${bounds.sampled.length} page${bounds.sampled.length === 1 ? '' : 's'}`;

  let html = `${cellLine}<b>Measured content</b><br />
    ${mm(box.width)} x ${mm(box.height)}, from ${mm(box.x)} left and ${mm(box.y)} up
    the source page (sampled ${sampled}).<br /><br />`;

  if (result && result.trimMargins) {
    const t = result.trimMargins;
    html += `<b>On the trimmed page</b><br />
      Scale: ${(result.scale * 100).toFixed(1)}%<br />
      Top: ${mm(t.top)} &nbsp; Bottom: ${mm(t.bottom)}<br />
      Binding: ${mm(t.binding)} &nbsp; Fore edge: ${mm(t.fore_edge)}<br /><br />`;
  }

  const warnings = [...bounds.warnings, ...((result && result.warnings) || [])];
  if (warnings.length > 0) {
    html += warnings
      .map((w) => `<div class="flash attention small">${escapeHtml(w)}</div>`)
      .join('');
  }
  report.innerHTML = html;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.innerText = text;
  return div.innerHTML;
}

/** @param { import("../models/configuration").Configuration } configuration */
export function renderFormFromSettings(configuration) {
  // Clear all checked attributes
  document.querySelectorAll('[type=radio]').forEach((e) => {
    e.checked = false;
  });
  document.querySelectorAll('[type=checkbox]').forEach((e) => {
    e.checked = false;
  });

  // Set checkboxes
  if (configuration.paperRotation90) {
    document.querySelector("input[name='paper_rotation_90']").checked = true;
  }

  if (configuration.rotatePage) {
    document.querySelector("input[name='rotate_page']").checked = true;
  }

  if (configuration.rightToLeft) {
    document.querySelector("input[name='right_to_left']").checked = true;
  }

  if (configuration.cropMarks) {
    document.querySelector("input[name='cropmarks']").checked = true;
  }

  if (configuration.sigOrderMarks) {
    document.querySelector("input[name='sig_order_marks']").checked = true;
  }

  if (configuration.pdfEdgeMarks) {
    document.querySelector("input[name='pdf_edge_marks']").checked = true;
  }

  if (configuration.cutMarks) {
    document.querySelector("input[name='cutmarks']").checked = true;
  }

  if (configuration.autoFitEnabled) {
    document.querySelector("input[name='auto_fit_enabled']").checked = true;
  }
  document.getElementById('auto_fit_details').style.display = configuration.autoFitEnabled
    ? 'block'
    : 'none';

  // Set radio options
  document.querySelector(`input[name="sig_format"][value="${configuration.sigFormat}"]`).checked =
    true;

  // A format tucked inside the wacky subsection would otherwise be invisible, so
  // reveal it - every ancestor, since opening that subsection alone leaves it
  // buried in a still-closed Signature Format. Asking whether it sits in there
  // beats listing the wacky formats again. The ordinary formats need nothing:
  // they are the default, and the collapsed heading still names the section.
  // Only on load; re-running this per change would stop the user closing them.
  const selectedFormat = document.querySelector(
    `input[name="sig_format"][value="${configuration.sigFormat}"]`
  );
  if (selectedFormat && selectedFormat.closest('#wacky_layouts_details')) {
    revealElement(selectedFormat);
  }
  document.querySelector(
    `input[name="wacky_spacing"][value="${configuration.wackySpacing}"]`
  ).checked = true;

  // Set french link stitches settings
  handleSewingMarksCheckboxState(configuration.sewingMarksEnabled);
  document.querySelector('input[name="add_sewing_marks_checkbox"]').checked =
    configuration.sewingMarksEnabled;
  document.querySelector('select[name="sewing_mark_locations"]').value =
    configuration.sewingMarkLocation;
  document.querySelector('input[name="sewing_marks_margin_pt"]').value =
    configuration.sewingMarksMarginPt;
  document.querySelector('input[name="sewing_marks_amount"]').value =
    configuration.sewingMarksAmount;
  document.querySelector('input[name="sewing_marks_tape_width_pt"]').value =
    configuration.sewingMarksTapeWidthPt;

  // Set freeform inputs
  document.querySelector('input[name="main_fore_edge_padding_pt"]').value =
    configuration.mainForeEdgePaddingPt;
  document.querySelector('input[name="binding_edge_padding_pt"]').value =
    configuration.bindingEdgePaddingPt;
  document.querySelector('input[name="top_edge_padding_pt"]').value =
    configuration.topEdgePaddingPt;
  document.querySelector('input[name="bottom_edge_padding_pt"]').value =
    configuration.bottomEdgePaddingPt;
  document.querySelector('input[name="fore_edge_padding_pt"]').value =
    configuration.foreEdgePaddingPt;
  document.querySelector('input[name="flyleafs"]').value = configuration.flyleafs;
  document.querySelector('input[name="trim_size_width"]').value = configuration.trimSizeWidth;
  document.querySelector('input[name="trim_size_height"]').value = configuration.trimSizeHeight;
  document.querySelector('input[name="content_margin_top_bottom"]').value =
    configuration.contentMarginTopBottom;
  document.querySelector('input[name="extra_binding_margin"]').value =
    configuration.extraBindingMargin;
  document.querySelector('input[name="ink_detect_dpi"]').value = configuration.inkDetectDpi;
  document.querySelector('input[name="ink_detect_sample_count"]').value =
    configuration.inkDetectSampleCount;
  document.querySelector('input[name="page_range"]').value = configuration.pageRange;

  // Set select options
  document.querySelector('select[name="source_rotation"]').value = configuration.sourceRotation;
  document.querySelector('select[name="pagelayout"]').value = configuration.pageLayout;
  document.querySelector('select[name="page_scaling"]').value = configuration.pageScaling;
  document.querySelector('select[name="page_positioning"]').value = configuration.pagePositioning;
  document.querySelector('select[name="print_file"]').value = configuration.printFile;
  document.querySelector('select[name="paper_size"]').value = configuration.paperSize;
  document.querySelector('select[name="paper_size_unit"]').value = configuration.paperSizeUnit;
  document.querySelector('select[name="printer_type"]').value = configuration.printerType;
  document.querySelector('select[name="trim_size_preset"]').value = configuration.trimSizePreset;
  document.querySelector('select[name="trim_size_unit"]').value = configuration.trimSizeUnit;

  // Set options which are not always present
  if (
    configuration.paperSize === 'CUSTOM' &&
    configuration.paperSizeCustomHeight !== undefined &&
    configuration.paperSizeCustomWidth !== undefined
  ) {
    document.querySelector('input[name="paper_size_custom_height"]').value =
      configuration.paperSizeCustomHeight;
    document.querySelector('input[name="paper_size_custom_width"]').value =
      configuration.paperSizeCustomWidth;
    updateAddOrRemoveCustomPaperOption();
    updatePaperSelectOptionsUnits();
    document.querySelector('select[name="paper_size"]').value = 'CUSTOM';
  }

  if (configuration.sigFormat == 'customsig') {
    document.querySelector("input[name='custom_sig']").value = configuration.customSigLength;
  } else {
    document.querySelector("input[name='sig_length']").value = configuration.sigLength;
  }

  // Hide and show elements based on configuration
  const sourceRotationExamples = Array.from(
    document.getElementsByClassName('source_rotation_example')
  );
  const selectedValue = `${configuration.sourceRotation}_example`;
  sourceRotationExamples.forEach((example) => {
    example.style.display = example.id === selectedValue ? 'flex' : 'none';
  });
}

export function clearPreview() {
  const previewFrame = document.getElementById('pdf');
  previewFrame.style.display = 'none';
  previewFrame.src = '';
}
