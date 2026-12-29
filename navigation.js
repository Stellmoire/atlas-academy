// A same-fragment anchor does not fire hashchange. Explicitly rerender in that case.
// Leave different fragments, modified clicks, downloads and new tabs to the browser.
export function bindSameRouteNavigation(root,currentHash,navigate){
 root.addEventListener("click",event=>{
  if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  const a=event.target?.closest?.("a.button[href]");if(!a||!root.contains(a)||a.hasAttribute("download")||(a.target&&a.target!=="_self"))return;
  const href=a.getAttribute("href");if(!href?.startsWith("#")||href!==currentHash())return;
  event.preventDefault();navigate(href);
 });
}
