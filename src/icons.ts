import icon0 from 'lucide-static/icons/paw-print.svg?raw';
import icon1 from 'lucide-static/icons/cat.svg?raw';
import icon2 from 'lucide-static/icons/hand-heart.svg?raw';
import icon3 from 'lucide-static/icons/cookie.svg?raw';
import icon4 from 'lucide-static/icons/circle-dot.svg?raw';
import icon5 from 'lucide-static/icons/megaphone.svg?raw';
import icon6 from 'lucide-static/icons/focus.svg?raw';
import icon7 from 'lucide-static/icons/rotate-ccw.svg?raw';
import icon8 from 'lucide-static/icons/volume-2.svg?raw';
import icon9 from 'lucide-static/icons/volume-x.svg?raw';
import icon10 from 'lucide-static/icons/sliders-horizontal.svg?raw';
import icon11 from 'lucide-static/icons/circle-help.svg?raw';
import icon12 from 'lucide-static/icons/sofa.svg?raw';
import icon13 from 'lucide-static/icons/expand.svg?raw';
import icon14 from 'lucide-static/icons/pause.svg?raw';
import icon15 from 'lucide-static/icons/play.svg?raw';
import icon16 from 'lucide-static/icons/mouse-pointer-2.svg?raw';
import icon17 from 'lucide-static/icons/move.svg?raw';
import icon18 from 'lucide-static/icons/footprints.svg?raw';
import icon19 from 'lucide-static/icons/rabbit.svg?raw';
import icon20 from 'lucide-static/icons/arrow-up-from-line.svg?raw';
import icon21 from 'lucide-static/icons/orbit.svg?raw';
import icon22 from 'lucide-static/icons/x.svg?raw';
import icon23 from 'lucide-static/icons/heart.svg?raw';
import icon24 from 'lucide-static/icons/coffee.svg?raw';
import icon25 from 'lucide-static/icons/chevron-down.svg?raw';
import icon26 from 'lucide-static/icons/sun.svg?raw';
import icon27 from 'lucide-static/icons/house.svg?raw';
import icon28 from 'lucide-static/icons/settings-2.svg?raw';
import icon29 from 'lucide-static/icons/chevron-right.svg?raw';
import icon30 from 'lucide-static/icons/circle-check.svg?raw';
import icon31 from 'lucide-static/icons/circle-user-round.svg?raw';
import icon32 from 'lucide-static/icons/menu.svg?raw';
import iconx0 from 'lucide-static/icons/feather.svg?raw';
import iconx1 from 'lucide-static/icons/users.svg?raw';
import iconx2 from 'lucide-static/icons/sparkles.svg?raw';
import iconx3 from 'lucide-static/icons/book-open.svg?raw';
import iconx4 from 'lucide-static/icons/pencil.svg?raw';
import iconx5 from 'lucide-static/icons/arrow-up.svg?raw';
import iconx6 from 'lucide-static/icons/arrow-down.svg?raw';
import iconx7 from 'lucide-static/icons/log-out.svg?raw';
import iconx8 from 'lucide-static/icons/log-in.svg?raw';
import iconx9 from 'lucide-static/icons/plus.svg?raw';
import iconv1 from 'lucide-static/icons/chevron-left.svg?raw';
import iconv2 from 'lucide-static/icons/clapperboard.svg?raw';
import iconv3 from 'lucide-static/icons/download.svg?raw';
import iconv5 from 'lucide-static/icons/rotate-cw.svg?raw';
import iconv6 from 'lucide-static/icons/undo-2.svg?raw';
import iconv7 from 'lucide-static/icons/check.svg?raw';
const icons: Record<string,string> = {
  'paw-print':icon0,
  'cat':icon1,
  'hand-heart':icon2,
  'cookie':icon3,
  'circle-dot':icon4,
  'megaphone':icon5,
  'focus':icon6,
  'rotate-ccw':icon7,
  'volume-2':icon8,
  'volume-x':icon9,
  'sliders-horizontal':icon10,
  'circle-help':icon11,
  'sofa':icon12,
  'expand':icon13,
  'pause':icon14,
  'play':icon15,
  'mouse-pointer-2':icon16,
  'move':icon17,
  'footprints':icon18,
  'rabbit':icon19,
  'arrow-up-from-line':icon20,
  'orbit':icon21,
  'x':icon22,
  'heart':icon23,
  'coffee':icon24,
  'chevron-down':icon25,
  'sun':icon26,
  'house':icon27,
  'settings-2':icon28,
  'chevron-right':icon29,
  'circle-check':icon30,
  'circle-user-round':icon31,
  'menu':icon32,
  'feather':iconx0,
  'users':iconx1,
  'sparkles':iconx2,
  'book-open':iconx3,
  'pencil':iconx4,
  'arrow-up':iconx5,
  'arrow-down':iconx6,
  'log-out':iconx7,
  'log-in':iconx8,
  'plus':iconx9,
  'chevron-left':iconv1,
  'clapperboard':iconv2,
  'download':iconv3,
  'rotate-cw':iconv5,
  'undo-2':iconv6,
  'check':iconv7,
};
export const icon = (name:string) => '<span aria-hidden="true" class="icon">' + icons[name] + '</span>';
