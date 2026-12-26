import help from 'lucide-static/icons/circle-help.svg';
import eye from 'lucide-static/icons/eye.svg';
import eyeOff from 'lucide-static/icons/eye-off.svg';
import hand from 'lucide-static/icons/hand.svg';
import maximize from 'lucide-static/icons/maximize.svg';
import minimize from 'lucide-static/icons/minimize.svg';
import pencil from 'lucide-static/icons/pencil.svg';
import pine from 'lucide-static/icons/tree-pine.svg';
import orbit from 'lucide-static/icons/orbit.svg';
import heart from 'lucide-static/icons/heart.svg';
import add from 'lucide-static/icons/image-plus.svg';
import rotate from 'lucide-static/icons/rotate-3d.svg';
import camera from 'lucide-static/icons/camera.svg';
import x from 'lucide-static/icons/x.svg';
import images from 'lucide-static/icons/images.svg';
import left from 'lucide-static/icons/chevron-left.svg';
import right from 'lucide-static/icons/chevron-right.svg';
import trash from 'lucide-static/icons/trash-2.svg';
const fireworks =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round"><path d="M12 13Q12 7 6 6m6 7q1-6 6-7m-6 8q-4-5-9-2m9 2q4-5 9-2M11 15q-4-1-5 4m7-4q4-1 5 4M12 15v7M12 3v3M3 6l1 1m17-1-1 1M3 16h1m16 0h1"/></svg>';
const icons = {
  'circle-help': help,
  eye,
  'eye-off': eyeOff,
  hand,
  maximize,
  minimize,
  pencil,
  'tree-pine': pine,
  orbit,
  heart,
  fireworks,
  'image-plus': add,
  'rotate-3d': rotate,
  camera,
  x,
  images,
  'chevron-left': left,
  'chevron-right': right,
  'trash-2': trash,
};
export const drawIcon = (el, key) => {
  el.innerHTML = icons[key];
  el.setAttribute('aria-hidden', 'true');
};
document.querySelectorAll('[data-icon]').forEach((el) => drawIcon(el, el.dataset.icon));
