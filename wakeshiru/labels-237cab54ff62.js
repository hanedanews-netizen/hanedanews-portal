// 短縮名は完全一致だけを使用。自治体ごとの例外は5桁コード別に追加する。
window.WakeshiruLabels=(()=>{
 const groups=[
 ['burn','可燃','燃やすごみ|もやすごみ|可燃|可燃ごみ|燃えるごみ'],
 ['hard','不燃','不燃|不燃ごみ|燃やさないごみ|燃えないごみ|もやさないごみ|燃やさないごみ（水銀製品は原本の丸印を確認）'],
 ['recycle','資源','資源|資源ごみ'],
 ['pet','PET','ペットボトル'],
 ['plastic','プラ','プラ|プラスチック|プラマーク|容器包装プラ|資源プラスチック|資源（プラスチック）'],
 ['paper','古紙','古紙'],['paper','紙・布','資源（段ボール・紙・布類）'],
 ['bottle','びん/缶','びん・缶|飲食用びん・かん'],
 ['bottle','びん/缶/PET','びん・缶・ペットボトル|資源（びん・かん・ペットボトル）'],
 ['bottle','びん/缶/プラ','びん・かん・プラ'],
 ['paper','古紙/プラ','古紙・プラスチック|容器包装プラ・古紙'],
 ['paper','古紙/PET','古紙・ペットボトル'],
 ['metal','金属/陶器/ガラス','金属・陶器・ガラスごみ|陶器・ガラス・金属ごみ'],
 ['lamp','蛍光/管等','蛍光管等']
 ]
 const lookup=new Map(groups.flatMap(([type,abbr,names])=>names.split('|').map(n=>[n,[type,abbr]])))
 const local=new Map()
 function badge(code,name,i){
  const [style,label]=local.get(code)?.get(name)||lookup.get(name)||['other','区分'+(i+1)]
  return '<span class="wk wk-'+style+'" aria-hidden="true">'+label.split('/').map(s=>'<span>'+s+'</span>').join('')+'</span>'
 }
 return {badge}
})()
