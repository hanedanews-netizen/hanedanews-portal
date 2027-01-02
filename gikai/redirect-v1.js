const nextLink=document.getElementById('next');
const destination=new URL(nextLink.href);
destination.search=location.search;
destination.hash=location.hash;
nextLink.href=destination.href;
location.replace(destination.href);
