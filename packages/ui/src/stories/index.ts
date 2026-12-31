import { stories as avatar } from "../components/avatar/avatar.stories";
import { stories as badge } from "../components/badge/badge.stories";
import { stories as bookingSteps } from "../components/booking-steps/booking-steps.stories";
import { stories as button } from "../components/button/button.stories";
import { stories as callout } from "../components/callout/callout.stories";
import { stories as card } from "../components/card/card.stories";
import { stories as chat } from "../components/chat/chat.stories";
import { stories as choiceRow } from "../components/choice-row/choice-row.stories";
import { stories as choiceTiles } from "../components/choice-tiles/choice-tiles.stories";
import { stories as checkbox } from "../components/checkbox/checkbox.stories";
import { stories as confirmSheet } from "../components/confirm-sheet/confirm-sheet.stories";
import { stories as dataTable } from "../components/data-table/data-table.stories";
import { stories as calendar } from "../components/calendar/calendar.stories";
import { stories as dateFit } from "../components/date-fit/date-fit.stories";
import { stories as dateInput } from "../components/date-input/date-input.stories";
import { stories as dateRangeField } from "../components/date-range-field/date-range-field.stories";
import { stories as filterChip } from "../components/filter-chip/filter-chip.stories";
import { stories as factList } from "../components/fact-list/fact-list.stories";
import { stories as foodMark } from "../components/food-mark/food-mark.stories";
import { stories as functionBar } from "../components/function-bar/function-bar.stories";
import { stories as icon } from "../components/icon/icon.stories";
import { stories as image } from "../components/image/image.stories";
import { stories as photo } from "../components/photo/photo.stories";
import { stories as budgetRooms } from "../components/budget-rooms/budget-rooms.stories";
import { stories as venueScale } from "../components/venue-scale/venue-scale.stories";
import { stories as pictureViewer } from "../components/picture-viewer/picture-viewer.stories";
import { stories as pinnedPicture } from "../components/pinned-picture/pinned-picture.stories";
import { stories as valuePill } from "../components/value-pill/value-pill.stories";
import { stories as wordmark } from "../components/wordmark/wordmark.stories";
import { stories as video } from "../components/video/video.stories";
import { stories as input } from "../components/input/input.stories";
import { stories as internalPanel } from "../components/internal-panel/internal-panel.stories";
import { stories as layout } from "../components/layout/layout.stories";
import { stories as link } from "../components/link/link.stories";
import { stories as listItem } from "../components/list-item/list-item.stories";
import { stories as loadMore } from "../components/load-more/load-more.stories";
import { stories as longRows } from "../components/long-rows/long-rows.stories";
import { stories as moneyText } from "../components/money-text/money-text.stories";
import { stories as navRail } from "../components/nav-rail/nav-rail.stories";
import { stories as checkList } from "../components/check-list/check-list.stories";
import { stories as numberedList } from "../components/numbered-list/numbered-list.stories";
import { stories as offlineBanner } from "../components/offline-banner/offline-banner.stories";
import { stories as otpInput } from "../components/otp-input/otp-input.stories";
import { stories as phoneInput } from "../components/phone-input/phone-input.stories";
import { stories as pageMenu } from "../components/page-menu/page-menu.stories";
import { stories as priceBar } from "../components/price-bar/price-bar.stories";
import { stories as progressBar } from "../components/progress-bar/progress-bar.stories";
import { stories as rating } from "../components/rating/rating.stories";
import { stories as queryErrorState } from "../components/query-error-state/query-error-state.stories";
import { stories as screenHeader } from "../components/screen-header/screen-header.stories";
import { stories as sectionError } from "../components/section-error/section-error.stories";
import { stories as signInLayout } from "../components/sign-in-layout/sign-in-layout.stories";
import { stories as screen } from "../components/screen/screen.stories";
import { stories as section } from "../components/section/section.stories";
import { stories as segmentedControl } from "../components/segmented-control/segmented-control.stories";
import { stories as select } from "../components/select/select.stories";
import { stories as drawer } from "../components/drawer/drawer.stories";
import { stories as scrollRow } from "../components/scroll-row/scroll-row.stories";
import { stories as shareBar } from "../components/share-bar/share-bar.stories";
import { stories as sheet } from "../components/sheet/sheet.stories";
import { stories as skeleton } from "../components/skeleton/skeleton.stories";
import { stories as stat } from "../components/stat/stat.stories";
import { stories as states } from "../components/state-view/state-view.stories";
import { stories as statusChip } from "../components/status-chip/status-chip.stories";
import { stories as stepper } from "../components/stepper/stepper.stories";
import { stories as tabBar } from "../components/tab-bar/tab-bar.stories";
import { stories as text } from "../components/text/text.stories";
import { stories as timeInput } from "../components/time-input/time-input.stories";
import { stories as toast } from "../components/toast/toast.stories";
import { stories as toggle } from "../components/toggle/toggle.stories";
import type { StoryModule } from "./define";
import { stories as tokens } from "./tokens.stories";

/**
 * The living catalogue, in reading order: foundations, actions and forms, status, surfaces, feedback,
 * then the screen scaffold and navigation. The gallery renders it on web and native.
 */
export const allStories: readonly StoryModule[] = [
  tokens,
  text,
  wordmark,
  icon,
  layout,
  bookingSteps,
  button,
  link,
  filterChip,
  segmentedControl,
  choiceRow,
  choiceTiles,
  input,
  otpInput,
  phoneInput,
  toggle,
  checkbox,
  select,
  calendar,
  dateFit,
  dateInput,
  timeInput,
  dateRangeField,
  statusChip,
  chat,
  badge,
  card,
  listItem,
  section,
  dataTable,
  loadMore,
  longRows,
  internalPanel,
  stat,
  avatar,
  priceBar,
  progressBar,
  rating,
  shareBar,
  stepper,
  callout,
  offlineBanner,
  moneyText,
  factList,
  numberedList,
  checkList,
  foodMark,
  functionBar,
  photo,
  budgetRooms,
  venueScale,
  image,
  pinnedPicture,
  pictureViewer,
  valuePill,
  video,
  skeleton,
  states,
  queryErrorState,
  sectionError,
  scrollRow,
  sheet,
  drawer,
  confirmSheet,
  toast,
  screenHeader,
  screen,
  signInLayout,
  tabBar,
  navRail,
  pageMenu,
];

export { defineStories } from "./define";
export type { Story, StoryModule } from "./define";
