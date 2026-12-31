// @ts-check
// The page's words in Vietnamese and English (D2.4: the labels belong to the
// plugin, not to the app). Nothing here prints an id, a byte count or a revision
// number on its own; those stay in the support details.

const vi = {
  title: 'Kho tài liệu', intro: 'Trợ lý trả lời theo những gì viết ở đây.',
  collection: 'Bộ sưu tập', chooseCollection: 'Chọn bộ sưu tập', moreCollections: 'Xem thêm bộ sưu tập', newCollection: 'Tạo bộ sưu tập',
  collectionName: 'Tên bộ sưu tập', create: 'Tạo', cancel: 'Hủy', reload: 'Tải lại',
  noCollections: 'Chưa có tài liệu nào', noCollectionsHint: 'Dán bảng giá, câu hỏi thường gặp hay chính sách. Trợ lý trả lời khách theo đúng nội dung đó.', firstCollection: 'Tài liệu chung',
  whoReads: 'Ai đọc được?', whoAll: 'Mọi trợ lý, cả trợ lý trả lời khách', whoAllHint: 'Khách hỏi thì nghe được nội dung này.', whoLead: 'Chỉ Lead', whoLeadHint: 'Dành cho chuyện nội bộ.', whoNeeded: 'Chọn ai đọc được trước khi lưu.',
  savedForAll: 'Đã lưu. Mọi trợ lý dùng bản này từ câu trả lời tới.', savedFor: (/** @type {string[]} */ n) => n.length ? `Đã lưu. Chỉ ${n.join(', ')} đọc được.` : 'Đã lưu. Chưa trợ lý nào đọc được.', openToAll: 'Cho mọi trợ lý đọc', moreFields: 'Nhãn và địa chỉ gốc',
  tabDocuments: 'Tài liệu', tabGrants: 'Quyền đọc', tabActivity: 'Hoạt động',
  search: 'Tìm', searchLabel: 'Tìm tài liệu', searchHint: 'Tìm trong bộ sưu tập (gõ sai vẫn tìm được)', clearSearch: 'Bỏ tìm kiếm',
  resultsFor: (/** @type {number} */ n, /** @type {string} */ q) => `${n} kết quả gần đúng cho “${q}”`,
  notFound: (/** @type {string} */ q) => `Không tìm thấy “${q}”`, emptyCollection: 'Bộ sưu tập chưa có tài liệu', emptyHint: 'Dán nội dung, hoặc nhập một trang web công khai.',
  addDocument: 'Thêm tài liệu', importURL: 'Nhập từ đường dẫn', firstPage: 'Về trang đầu', nextPage: 'Trang sau',
  back: 'Danh sách', edit: 'Sửa tài liệu', readMore: 'Đọc tiếp', remove: 'Xóa tài liệu…', removeCollection: 'Xóa bộ sưu tập…',
  removeDocHint: 'Xóa tài liệu khỏi bộ sưu tập. Các cuộc trò chuyện cũ vẫn giữ nguyên.',
  confirmRemoveDoc: (/** @type {string} */ name) => `Xóa tài liệu “${name}”? Không hoàn tác được.`,
  confirmRemovePool: (/** @type {string} */ name, /** @type {number} */ n) => `Xóa bộ sưu tập “${name}” cùng ${n} tài liệu, quyền và lịch sử của nó? Không hoàn tác được. Bộ còn bộ con thì chưa xóa được.`,
  confirmYes: 'Xóa', fieldTitle: 'Tiêu đề', fieldBody: 'Nội dung', fieldURL: 'Địa chỉ trang web công khai', urlHint: 'Chỉ một trang. Địa chỉ nội bộ sẽ bị từ chối.',
  fieldTags: 'Nhãn', tagsHint: 'Phân cách bằng dấu phẩy.', fieldSource: 'Địa chỉ gốc của nội dung (nếu có)',
  editing: (/** @type {number} */ r) => r ? `Bản sửa ${r} · bạn đang sửa` : 'Tài liệu mới', save: 'Lưu', fieldNeeded: 'Cần điền ô này.', urlInvalid: 'Địa chỉ phải là trang web công khai (http hoặc https).', tooLong: 'Nội dung dài hơn mức sửa trực tiếp được. Hãy rút gọn, hoặc nhập từ một đường dẫn công khai.',
  tooLongToEdit: 'Tài liệu dài hơn mức sửa trực tiếp được; có thể thay bằng một đường dẫn công khai.',
  conflict: 'Có người vừa lưu bản mới của tài liệu này nên bản của bạn chưa được lưu. Bản sửa của bạn vẫn được giữ.',
  conflictPool: 'Bộ sưu tập vừa đổi nên thay đổi chưa được lưu. Tải lại rồi thử lại.',
  yourVersion: 'Bản của bạn', viewLatest: 'Xem bản mới nhất', copyMine: 'Sao chép bản của bạn', copied: 'Đã sao chép.', copyFailed: 'Không sao chép được; hãy chọn và sao chép thủ công.',
  overwrite: 'Lưu đè lên bản mới nhất…', latestLoaded: 'Đã tải bản mới nhất. Bản của bạn vẫn ở dưới; bấm Lưu để lưu đè lên bản này.',
  gone: 'Tài liệu này vừa bị xóa nên bản của bạn chưa được lưu. Bản sửa của bạn vẫn được giữ; bấm Lưu thành tài liệu mới để tạo lại.', saveNew: 'Lưu thành tài liệu mới',
  unknown: 'Không biết lần lưu trước đã tới nơi chưa (mất kết nối giữa chừng). Gửi lại đúng yêu cầu đó sẽ không tạo bản thứ hai.',
  resend: 'Gửi lại', checkStatus: 'Kiểm tra trạng thái',
  recovered: 'Trang vừa mở lại khi một thay đổi chưa được xác nhận. Kiểm tra trạng thái trước; nội dung bản sửa không được lưu trên thiết bị.',
  recoveredMissing: 'Thay đổi đó chưa được nhận. Nội dung không được lưu trên thiết bị, hãy nhập lại.',
  replayed: (/** @type {string} */ at) => `Đã lưu một lần${at ? ', lúc ' + at : ''}. Lần gửi lại chỉ nhận lại xác nhận cũ.`,
  saved: { upsert: 'Đã lưu.', remove: 'Đã xóa tài liệu.', pool_create: 'Đã tạo bộ sưu tập.', pool_remove: 'Đã xóa bộ sưu tập.', pool_update: 'Đã đổi ai đọc được.' },
  failed: 'Kho dữ liệu chưa lưu được. Bản sửa của bạn vẫn được giữ, bạn có thể thử lại.',
  busy: 'Kho đang bận. Thử lại sau ít phút.', retry: 'Thử lại', loading: 'Đang tải…', working: 'Đang xử lý…',
  noStorage: 'Không lưu được thông tin khôi phục trên thiết bị. Đừng tải lại trang trước khi kiểm tra xong yêu cầu.',
  loadFailed: 'Chưa đọc được kho dữ liệu. Thử lại sau ít phút. Vẫn không được thì hỏi Lead “kho tài liệu có mở được không”.',
  grantsIntro: 'Muốn cho riêng một trợ lý đọc, nhắn Lead: “cho … đọc bộ này”.',
  grantSoot: 'Trợ lý', grantLevel: 'Quyền', hostManager: 'Quản lý kho',
  levels: { '': 'Không có quyền', read: 'Đọc', write: 'Đọc và ghi', manage: 'Quản lý' }, readers: (/** @type {string[]} */ n) => n.length ? `Đọc được: ${n.join(', ')}` : 'Chưa trợ lý nào đọc được',
  documents: (/** @type {number} */ n) => `${n} tài liệu`,
  activityIntro: (/** @type {number} */ n) => `Giữ tối đa ${n} sự kiện. Nhật ký truy cập không xác nhận dữ liệu đã được dùng trong câu trả lời.`,
  noActivity: 'Chưa có hoạt động nào trong bộ sưu tập này.', newest: 'Mới nhất', older: 'Trang trước đó', expired: 'Các hoạt động cũ hơn đã hết thời gian lưu.',
  events: { pool_create: 'Tạo bộ sưu tập', pool_update: 'Đổi cài đặt bộ sưu tập', pool_remove: 'Xóa bộ sưu tập', append: 'Thêm quan sát', upsert: 'Thêm / cập nhật', remove: 'Xóa tài liệu', grant: 'Cấp quyền', revoke: 'Thu hồi quyền', read: 'Đọc tài liệu', list: 'Xem danh sách', search: 'Tìm dữ liệu' },
  statuses: { succeeded: 'Đã hoàn tất', failed: 'Thất bại', rejected: 'Đã từ chối', pending: 'Đang xử lý', uncertain: 'Chưa xác nhận' },
  human: (/** @type {string} */ _via) => 'Do người thêm', unrecorded: 'Chưa ghi nhận', untitled: 'Tài liệu chưa đặt tên',
  source: 'Xuất xứ', typed: 'Bản ghi lại', noSource: 'Chưa ghi địa chỉ gốc', bySoot: 'Do trợ lý thêm vào', noTags: 'Chưa có nhãn', changed: 'Tài liệu đã đổi. Tải lại từ đầu để xem cùng một bản.',
  support: 'Thông tin hỗ trợ', requestID: 'Mã yêu cầu',
  publicTitle: 'Mọi trợ lý đọc được', publicLabel: 'Cho mọi trợ lý đọc, cả trợ lý trả lời khách',
  publicOn: 'Khách hỏi thì nghe được nội dung trong bộ này.',
  publicOff: 'Đang chỉ có trợ lý ở bảng dưới đọc được. Bật khi bộ này chỉ có điều nói được với khách, như bảng giá.',
  publicBadge: 'Trợ lý trả lời khách đọc được', confirmPublic: (/** @type {string} */ name) => `Cho mọi trợ lý đọc “${name}”? Khách hỏi thì nghe được mọi tài liệu trong bộ này, cả tài liệu thêm sau này.`, confirmPublicYes: 'Cho đọc',
};

/** @type {typeof vi} */
const en = {
  title: 'Library', intro: 'Assistants answer from what is written here.',
  collection: 'Collection', chooseCollection: 'Choose a collection', moreCollections: 'More collections', newCollection: 'New collection',
  collectionName: 'Collection name', create: 'Create', cancel: 'Cancel', reload: 'Reload',
  noCollections: 'No documents yet', noCollectionsHint: 'Paste a price list, common questions or a policy. Assistants answer customers from exactly that.', firstCollection: 'Shared documents',
  whoReads: 'Who can read it?', whoAll: 'Every assistant, also those that answer customers', whoAllHint: 'Customers who ask may hear it.', whoLead: 'Only the Lead', whoLeadHint: 'For internal matters.', whoNeeded: 'Choose who can read it before saving.',
  savedForAll: 'Saved. Every assistant uses this version from the next answer.', savedFor: n => n.length ? `Saved. Only ${n.join(', ')} can read it.` : 'Saved. No assistant can read it yet.', openToAll: 'Let every assistant read it', moreFields: 'Tags and source',
  tabDocuments: 'Documents', tabGrants: 'Readers', tabActivity: 'Activity',
  search: 'Search', searchLabel: 'Search documents', searchHint: 'Search this collection (typos are fine)', clearSearch: 'Clear search',
  resultsFor: (n, q) => `${n} close matches for “${q}”`,
  notFound: q => `Nothing found for “${q}”`, emptyCollection: 'This collection has no documents', emptyHint: 'Paste text, or import a public web page.',
  addDocument: 'Add document', importURL: 'Import from a link', firstPage: 'First page', nextPage: 'Next page',
  back: 'List', edit: 'Edit document', readMore: 'Read more', remove: 'Delete document…', removeCollection: 'Delete collection…',
  removeDocHint: 'Removes the document from the collection. Past conversations stay as they are.',
  confirmRemoveDoc: name => `Delete “${name}”? This cannot be undone.`,
  confirmRemovePool: (name, n) => `Delete “${name}” with its ${n} documents, permissions and history? This cannot be undone. A collection with sub-collections cannot be deleted yet.`,
  confirmYes: 'Delete', fieldTitle: 'Title', fieldBody: 'Content', fieldURL: 'Public web page address', urlHint: 'One page only. Internal addresses are refused.',
  fieldTags: 'Tags', tagsHint: 'Separate with commas.', fieldSource: 'Where this content came from (optional)',
  editing: r => r ? `Version ${r} · you are editing` : 'New document', save: 'Save', fieldNeeded: 'This field is required.', urlInvalid: 'The address must be a public web page (http or https).', tooLong: 'This is longer than can be edited here. Shorten it, or import it from a public link.',
  tooLongToEdit: 'This document is longer than can be edited here; you can replace it with a public link.',
  conflict: 'Someone saved a newer version of this document, so yours was not saved. Your edits are kept.',
  conflictPool: 'The collection changed, so nothing was saved. Reload and try again.',
  yourVersion: 'Your version', viewLatest: 'View the latest version', copyMine: 'Copy your version', copied: 'Copied.', copyFailed: 'Could not copy; select and copy it by hand.',
  overwrite: 'Save over the latest version…', latestLoaded: 'Latest version loaded. Your text is below; Save writes it over this version.',
  gone: 'This document was just deleted, so yours was not saved. Your edits are kept; press Save as a new document to make it again.', saveNew: 'Save as a new document',
  unknown: 'We do not know whether the last save reached the server (the connection dropped). Resending that same request never makes a second copy.',
  resend: 'Resend', checkStatus: 'Check status',
  recovered: 'The page reopened while a change was unconfirmed. Check its status first; the edited content was not stored on this device.',
  recoveredMissing: 'The server never received that change. The content was not stored on this device; enter it again.',
  replayed: at => `Saved once${at ? ' at ' + at : ''}. The resend only fetched the earlier confirmation.`,
  saved: { upsert: 'Saved.', remove: 'Document deleted.', pool_create: 'Collection created.', pool_remove: 'Collection deleted.', pool_update: 'Visibility changed.' },
  failed: 'The library could not save this. Your edits are kept; you can try again.',
  busy: 'The server is busy. Try again in a few minutes.', retry: 'Try again', loading: 'Loading…', working: 'Working…',
  noStorage: 'Recovery details could not be stored on this device. Do not reload until the request is checked.',
  loadFailed: 'Could not read the library. Try again in a few minutes. If it still fails, ask the Lead whether the library can be opened.',
  grantsIntro: 'To let one assistant read it, tell the Lead: “let … read this collection”.',
  grantSoot: 'Assistant', grantLevel: 'Access', hostManager: 'Library manager',
  levels: { '': 'No access', read: 'Read', write: 'Read and write', manage: 'Manage' }, readers: n => n.length ? `Readable by: ${n.join(', ')}` : 'No assistant can read it yet',
  documents: n => `${n} documents`,
  activityIntro: n => `Keeps at most ${n} events. Access records do not prove a source was used in an answer.`,
  noActivity: 'No activity in this collection yet.', newest: 'Newest', older: 'Older', expired: 'Older activity has expired.',
  events: { pool_create: 'Collection created', pool_update: 'Collection settings changed', pool_remove: 'Collection deleted', append: 'Observation added', upsert: 'Added / updated', remove: 'Document deleted', grant: 'Access granted', revoke: 'Access revoked', read: 'Document read', list: 'List viewed', search: 'Searched' },
  statuses: { succeeded: 'Done', failed: 'Failed', rejected: 'Refused', pending: 'In progress', uncertain: 'Unconfirmed' },
  human: _via => 'Added by a person', unrecorded: 'Not recorded', untitled: 'Untitled document',
  source: 'Source', typed: 'Typed copy', noSource: 'No source address', bySoot: 'Added by an assistant', noTags: 'No tags', changed: 'The document changed. Reload it from the start to read one version.',
  support: 'Support details', requestID: 'Request ID',
  publicTitle: 'Every assistant can read it', publicLabel: 'Let every assistant read it, also those that answer customers',
  publicOn: 'Customers who ask may hear what is in this collection.',
  publicOff: 'Only the assistants in the table below can read it. Turn it on when everything here may be told to customers, such as a price list.',
  publicBadge: 'Assistants that answer customers can read it', confirmPublic: name => `Let every assistant read “${name}”? Customers who ask may hear every document in it, including ones added later.`, confirmPublicYes: 'Let them read',
};

export const STRINGS = { vi, en };
/** @param {string} locale */
export const strings = locale => locale === 'en' ? en : vi;

/** A document title for a person: a `soot://` address or slug reads as words, keeping a date's dashes. */
export function docTitle(/** @type {string | undefined} */ title, id = '', t = vi) {
  const raw = (title || id).trim();
  if (!raw || (/\s/.test(raw) && !/^[a-z][\w+.-]*:\/\//i.test(raw))) return raw || t.untitled;
  const last = raw.replace(/[?#].*$/, '').split('/').filter(Boolean).at(-1) ?? raw;
  const words = last.replace(/\.(md|txt|markdown)$/i, '').replace(/(?<!\d)[-_]+|[-_]+(?!\d)/g, ' ').trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : raw;
}
export const sourceLine = (/** @type {string | undefined} */ source, t = vi) => !source ? t.noSource : /^soot:\/\//i.test(source) ? t.bySoot : source;
/** @param {{ kind: string, soot: string } | undefined} actor @param {(id: string) => string} name */
export const actorLabel = (actor, name, t = vi) => actor ? actor.kind === 'human' ? t.human(name(actor.soot)) : name(actor.soot) : t.unrecorded;
/** Who wrote a document, and that its text was typed when it names a page it was not fetched from. @param {{ kind: string, soot: string, typed?: boolean } | undefined} writer @param {(id: string) => string} name */
export const writerLabel = (writer, name, t = vi) => (writer?.typed ? `${t.typed} · ` : '') + actorLabel(writer, name, t);
export const utf8Bytes = (/** @type {string} */ text) => new TextEncoder().encode(text).length;
/** With no limit known nothing is editable inline, as before. */
export const overInlineLimit = (/** @type {number} */ bytes, /** @type {number | undefined} */ limit) => bytes > (limit || 0);
/** Readers of a collection: direct or inherited grants, team grants through their members, and host managers. */
export function readerIds(/** @type {any} */ d) {
  const ids = new Set(d.host_managers ?? []);
  for (const soot of d.bound_soots ?? []) if (d.effective_permissions?.[soot] ?? d.grants?.[soot]) ids.add(soot);
  for (const [team, level] of Object.entries(d.effective_team_grants ?? {})) if (level) for (const soot of d.teams?.[team] ?? []) ids.add(soot);
  return [...ids];
}
export const parseTags = (/** @type {string} */ text) => [...new Set(text.split(',').map(s => s.trim()).filter(Boolean))];
