export const localDev = ['localhost','127.0.0.1','[::1]'].includes(globalThis.location?.hostname);
export function installed(){
 // iOS Safari also exposes a non-standard standalone flag on Navigator.
 return matchMedia('(display-mode: standalone)').matches || Reflect.get(navigator,'standalone')===true;
}
export function pushSupported(){return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;}

// iPadOS in desktop-site mode reports Macintosh; touch points distinguish it
// from an ordinary Mac. Android's UA is separate from the iOS variants.
export function installPlatformFor(userAgent='',platform='',maxTouchPoints=0){
 if(/iPhone|iPad|iPod/i.test(userAgent)||(/Mac/i.test(platform)||/Macintosh/i.test(userAgent))&&maxTouchPoints>1)return 'ios';
 if(/Android/i.test(userAgent))return 'android';
 return 'desktop';
}
