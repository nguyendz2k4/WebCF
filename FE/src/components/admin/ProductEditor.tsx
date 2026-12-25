'use client';
import { useRef, useState } from 'react';
import { apiRequest, errorMessage } from '@/lib/api-client';
import type { Dataset, Row } from './model';
import type { ProductContent, SpecGroup } from '@/types/product-content';
import ProductImagePicker from './ProductImagePicker';

const equipmentFields = [
  ['groupsCount','Số họng pha','number','Ví dụ: 1'], ['boiler','Hệ thống nồi hơi','text','Ví dụ: Nồi hơi đơn'],
  ['boilerCapacity','Dung tích nồi hơi','text','Ví dụ: 1,5 lít'], ['pump','Loại bơm / áp suất','text','Ví dụ: 15 bar'],
  ['powerLabel','Công suất','text','Ví dụ: 800 W'], ['voltage','Điện áp','select',''],
  ['dailyCapacityLabel','Năng suất pha','text','Ví dụ: 1–4 tách/lần'], ['dimensions','Kích thước','text','Rộng × sâu × cao (cm)'],
  ['weightLabel','Khối lượng','text','Ví dụ: 1,5 kg'], ['warranty','Chính sách bảo hành','text','Ví dụ: 12 tháng theo chính sách hãng'],
] as const;
const ingredientFields = [
  ['origin','Xuất xứ nguyên liệu','text',''], ['subRegion','Vùng trồng','text',''], ['altitude','Độ cao','text',''],
  ['process','Phương pháp sơ chế','text',''], ['roastProfile','Mức rang','select',''], ['cuppingScore','Điểm cupping','number',''],
  ['unitSize','Quy cách đóng gói','text','Ví dụ: Túi 1 kg'], ['caseSize','Quy cách thùng','text','Ví dụ: 12 túi/thùng'],
  ['shelfLife','Hạn sử dụng','text','Ví dụ: 12 tháng'],
] as const;
const specTemplates: SpecGroup[] = [
  {name:'Thông số kỹ thuật',items:['Loại máy','Chức năng pha cà phê','Dạng nút điều khiển','Loại cà phê sử dụng','Chất liệu vỏ','Màu sắc'].map(label=>({label,value:''}))},
  {name:'Hiệu suất pha cà phê',items:['Vòi tạo hơi','Vòi rót cà phê'].map(label=>({label,value:''}))},
  {name:'Tiện ích và công nghệ',items:[{label:'Màn hình hiển thị',value:''}]},
  {name:'Xuất xứ',items:['Xuất xứ thương hiệu','Sản xuất tại'].map(label=>({label,value:''}))},
];

export default function ProductEditor({ row, data, permissions, onSaved, onBusy, onCancel }: {
  row: Row; data: Dataset; permissions: string[]; onSaved: () => void; onBusy: (value: boolean) => void; onCancel: () => void;
}) {
  const source = row._source ? JSON.parse(String(row._source)) : {};
  const exists = !!row._source;
  const [values,setValues] = useState<Record<string,string>>(() => {
    const result:Record<string,string>={name:source.name??'',domain:source.domain??'equipment',categoryId:source.categoryId??'',brandId:source.brandId??'',priceMode:source.priceMode??'fixed',price:String(source.price??''),shortDescription:source.shortDescription??'',leadTimeNotice:source.leadTimeNotice??''};
    for(const [key] of [...equipmentFields,...ingredientFields])result[key]=String(source[key]??'');
    return result;
  });
  const [images,setImages]=useState<string[]>(source.images??[]);
  const [content,setContent]=useState<ProductContent>(source.content??{specificationGroups:[],highlights:[],sections:[]});
  const [published,setPublished]=useState<boolean>(source.isPublished??false);
  const [available,setAvailable]=useState<boolean>(source.isAvailableForOrder??true);
  const [featured,setFeatured]=useState<boolean>(source.isFeatured??false);
  const [flavors,setFlavors]=useState<string>(()=>{try{return JSON.parse(source.flavorNotesJson??'[]').join(', ');}catch{return '';}});
  const [busy,setBusy]=useState(false); const [uploads,setUploads]=useState(0); const [errors,setErrors]=useState<string[]>([]);
  const can=(action:string)=>permissions.includes('Permissions.Products.'+action);
  const set=(key:string,value:string)=>setValues(v=>({...v,[key]:value}));
  const uploadCount=useRef(0);
  const changeUpload=(active:boolean)=>{uploadCount.current=Math.max(0,uploadCount.current+(active?1:-1));setUploads(uploadCount.current);onBusy(uploadCount.current>0);};
  const groups=content.specificationGroups;
  function updateGroup(index:number,group:SpecGroup){setContent(c=>({...c,specificationGroups:c.specificationGroups.map((g,i)=>i===index?group:g)}));}
  function removeGroup(index:number){setContent(c=>({...c,specificationGroups:c.specificationGroups.filter((_,i)=>i!==index)}));}
  async function save(event:React.FormEvent){
    event.preventDefault();if(busy||uploads)return;
    const missing:string[]=[];
    if(!values.name.trim())missing.push('Nhập tên sản phẩm.');
    if(!values.categoryId)missing.push('Chọn danh mục.');if(!values.brandId)missing.push('Chọn thương hiệu.');
    if(values.priceMode!=='contact' && (!values.price.trim() || !Number.isSafeInteger(Number(values.price)) || Number(values.price)<0))missing.push('Nhập giá bán nguyên đồng hợp lệ.');
    if(values.domain==='equipment' && values.groupsCount.trim() && (!Number.isSafeInteger(Number(values.groupsCount)) || Number(values.groupsCount)<0))missing.push('Số họng pha phải là số nguyên không âm (bỏ trống nếu không áp dụng).');
    if(values.domain==='ingredients' && values.cuppingScore.trim() && (!Number.isFinite(Number(values.cuppingScore)) || Number(values.cuppingScore)<0 || Number(values.cuppingScore)>100))missing.push('Điểm cupping phải nằm trong khoảng 0 đến 100.');
    if(published){if(!images.length)missing.push('Thêm ít nhất một ảnh sản phẩm.');if(values.domain==='equipment'&&!values.warranty.trim())missing.push('Nhập chính sách bảo hành để hiển thị sản phẩm.');if(values.domain==='ingredients'&&!values.unitSize.trim())missing.push('Nhập quy cách đóng gói để hiển thị sản phẩm.');}
    if(groups.some(g=>g.items.some(i=>(!!i.label.trim())!==(!!i.value.trim()) && !!i.value.trim())))missing.push('Nhập tên cho các thông số đã có giá trị.');
    const cleanGroups=groups.map(g=>({...g,name:g.name.trim(),items:g.items.filter(i=>i.value.trim()).map(i=>({label:i.label.trim(),value:i.value.trim()}))})).filter(g=>g.items.length);
    if(cleanGroups.some(g=>!g.name))missing.push('Nhập tên nhóm thông số.');
    if(missing.length){setErrors(missing);return;}
    const payload:Record<string,unknown>={name:values.name.trim(),domain:values.domain,categoryId:values.categoryId,brandId:values.brandId,shortDescription:values.shortDescription,priceMode:values.priceMode,price:values.priceMode==='contact'?null:Number(values.price),isAvailableForOrder:available,isFeatured:featured,isPublished:published,leadTimeNotice:values.leadTimeNotice||null,images,version:source.version??null,content:{specificationGroups:cleanGroups,highlights:content.highlights.filter(x=>x.trim()),sections:content.sections.filter(s=>s.heading.trim()||s.text.trim()||s.imageUrl)}};
    for(const [key,,kind] of (values.domain==='equipment'?equipmentFields:ingredientFields))payload[key]=values[key].trim()?(kind==='number'?Number(values[key]):values[key].trim()):null;
    if(values.domain==='ingredients')payload.flavorNotesJson=JSON.stringify(flavors.split(',').map(x=>x.trim()).filter(Boolean));
    setBusy(true);onBusy(true);setErrors([]);
    try {await apiRequest('/admin/products/'+(exists?encodeURIComponent(row.id)+'/editor':'editor'),{method:exists?'PUT':'POST',body:payload});onSaved();}
    catch(error){setErrors([errorMessage(error)]);}finally{setBusy(false);onBusy(false);}
  }
  function input(key:string,label:string,placeholder='',maxLength=200){return <label>{label}<input name={key} value={values[key]??''} onChange={e=>set(key,e.target.value)} placeholder={placeholder} maxLength={maxLength}/></label>;}
  return <form className="product-editor" onSubmit={save}>
    <fieldset disabled={busy||uploads>0}>
      <section className="pe-section"><h3>Thông tin sản phẩm</h3><p>Tên, phân loại và thương hiệu giúp khách hàng tìm đúng sản phẩm.</p>
        <div className="pe-grid">{input('name','Tên sản phẩm *','Ví dụ: Máy pha cà phê Espresso Tiross TS621',250)}
          <label>Nhóm sản phẩm<select name="domain" value={values.domain} onChange={e=>setValues(v=>({...v,domain:e.target.value,categoryId:''}))}><option value="equipment">Thiết bị cà phê</option><option value="ingredients">Nguyên liệu pha chế</option></select></label>
          <label>Danh mục *<select name="categoryId" value={values.categoryId} onChange={e=>set('categoryId',e.target.value)}><option value="">Chọn danh mục</option>{data.categories.filter(c=>c.domain===values.domain&&c.status!=='Ẩn').map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label>Thương hiệu *<select name="brandId" value={values.brandId} onChange={e=>set('brandId',e.target.value)}><option value="">Chọn thương hiệu</option>{data.brands.filter(b=>b.status!=='Ẩn').map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
          <label className="pe-wide">Mô tả ngắn (tùy chọn — để trống sẽ tự trích từ mô tả chi tiết)<textarea name="shortDescription" value={values.shortDescription} onChange={e=>set('shortDescription',e.target.value)} maxLength={2000} rows={3} placeholder="Tóm tắt công dụng và điểm nổi bật của sản phẩm"/></label>
        </div>
      </section>
      <section className="pe-section"><h3>Giá và trạng thái bán hàng</h3><div className="pe-grid">
        <label>Kiểu giá<select name="priceMode" value={values.priceMode} disabled={exists&&!can('EditPrice')} onChange={e=>set('priceMode',e.target.value)}><option value="fixed">Giá cố định</option><option value="from">Giá từ</option><option value="contact">Liên hệ báo giá</option></select></label>
        {values.priceMode!=='contact'&&<label>Giá bán (₫) *<input name="price" type="number" min="0" max="999999999999" step="1" value={values.price} disabled={exists&&!can('EditPrice')} onChange={e=>set('price',e.target.value)}/></label>}
        <label>Hiển thị<select name="visibility" value={published?'visible':'hidden'} disabled={!can('Publish')} onChange={e=>setPublished(e.target.value==='visible')}><option value="hidden">Ẩn khỏi cửa hàng</option><option value="visible">Hiển thị trên cửa hàng</option></select>{!can('Publish')&&<small>Tài khoản của bạn chưa có quyền thay đổi hiển thị.</small>}</label>
        <label>Nhận đơn<select value={available?'yes':'no'} onChange={e=>setAvailable(e.target.value==='yes')}><option value="yes">Nhận đặt hàng</option><option value="no">Ngừng nhận đơn</option></select></label>
        {input('leadTimeNotice','Thời gian cung ứng','Ví dụ: Giao hàng trong 2–3 ngày',300)}
        <label>Sản phẩm nổi bật<select value={featured?'yes':'no'} onChange={e=>setFeatured(e.target.value==='yes')}><option value="no">Không</option><option value="yes">Có</option></select></label>
      </div></section>
      <section className="pe-section"><h3>Hình ảnh sản phẩm</h3><p>Ảnh đầu tiên là ảnh đại diện. Có thể thêm tối đa 30 ảnh và đổi thứ tự.</p>
        <div className="pe-gallery">{images.map((url,i)=><div key={url} className="pe-photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}<img src={url} alt={`Ảnh sản phẩm ${i+1}`}/><small>{i===0?'Ảnh đại diện':`Ảnh ${i+1}`}</small>
          <div><button type="button" aria-label={`Đưa ảnh ${i+1} lên trước`} disabled={!i} onClick={()=>setImages(a=>{const b=[...a];[b[i-1],b[i]]=[b[i],b[i-1]];return b;})}>←</button><button type="button" aria-label={`Xóa ảnh ${i+1}`} onClick={()=>setImages(a=>a.filter((_,j)=>i!==j))}>Xóa</button></div>
        </div>)}</div>
        {images.length<30&&<ProductImagePicker value="" label="Thêm ảnh sản phẩm" onChange={url=>url&&setImages(a=>a.includes(url)?a:[...a,url])} onBusy={changeUpload}/>}
      </section>
      <section className="pe-section"><h3>{values.domain==='equipment'?'Thông số thiết bị và bảo hành':'Thông tin nguyên liệu và đóng gói'}</h3><div className="pe-grid">
        {(values.domain==='equipment'?equipmentFields:ingredientFields).map(([key,label,kind,placeholder])=><label key={key}>{label}{published&&['warranty','unitSize'].includes(key)?' *':''}
          {kind==='select'?<select name={key} value={values[key]} onChange={e=>set(key,e.target.value)}><option value="">Chưa cung cấp</option>{(key==='voltage'?['220V','380V','220V/380V']:['Light','Medium','Medium-Dark','Dark']).map(v=><option key={v}>{v}</option>)}</select>:<input name={key} type={kind} value={values[key]} placeholder={placeholder} min={key==='groupsCount'?1:0} max={key==='cuppingScore'?100:undefined} step={key==='cuppingScore'?0.01:1} maxLength={200} onChange={e=>set(key,e.target.value)}/>}
        </label>)}
        {values.domain==='ingredients'&&<label>Hương vị nổi bật<input value={flavors} onChange={e=>setFlavors(e.target.value)} placeholder="Socola, caramel, trái cây"/></label>}
      </div></section>
      <section className="pe-section"><h3>Thông số bổ sung theo nhóm</h3><p>Nhập các thông số riêng như loại máy, chức năng pha, chất liệu, màu sắc, vòi hơi và nơi sản xuất.</p>
        {!groups.length&&values.domain==='equipment'&&<button type="button" className="adm-secondary" onClick={()=>setContent(c=>({...c,specificationGroups:structuredClone(specTemplates)}))}>Dùng mẫu thông số máy pha</button>}
        {groups.map((g,gi)=><div className="pe-group" key={gi}><div className="pe-group-title"><label>Tên nhóm<input aria-label={`Tên nhóm ${gi+1}`} value={g.name} maxLength={100} onChange={e=>updateGroup(gi,{...g,name:e.target.value})}/></label><button type="button" className="adm-secondary" onClick={()=>removeGroup(gi)}>Xóa nhóm</button></div>
          {g.items.map((item,ii)=><div className="pe-spec-row" key={ii}><input aria-label={`Tên thông số ${gi+1}-${ii+1}`} value={item.label} placeholder="Tên thông số" maxLength={100} onChange={e=>updateGroup(gi,{...g,items:g.items.map((x,i)=>i===ii?{...x,label:e.target.value}:x)})}/><input aria-label={`Giá trị ${gi+1}-${ii+1}`} value={item.value} placeholder="Giá trị, ví dụ: Nhựa cao cấp" maxLength={500} onChange={e=>updateGroup(gi,{...g,items:g.items.map((x,i)=>i===ii?{...x,value:e.target.value}:x)})}/><button type="button" aria-label={`Xóa thông số ${gi+1}-${ii+1}`} onClick={()=>updateGroup(gi,{...g,items:g.items.filter((_,i)=>i!==ii)})}>×</button></div>)}
          {g.items.length<30&&<button type="button" className="adm-secondary" onClick={()=>updateGroup(gi,{...g,items:[...g.items,{label:'',value:''}]})}>Thêm thông số</button>}
        </div>)}
        {groups.length<10&&<button type="button" className="adm-secondary" onClick={()=>setContent(c=>({...c,specificationGroups:[...c.specificationGroups,{name:'',items:[{label:'',value:''}]}]}))}>Thêm nhóm thông số</button>}
      </section>
      <section className="pe-section"><h3>Ưu điểm nổi bật</h3><label>Mỗi dòng là một ưu điểm<textarea value={content.highlights.join('\n')} maxLength={10000} rows={4} onChange={e=>setContent(c=>({...c,highlights:e.target.value.split('\n')}))} placeholder={'Thiết kế nhỏ gọn, phù hợp căn bếp\nCó vòi đánh sữa cho Cappuccino'}/></label></section>
      <section className="pe-section"><h3>Mô tả chi tiết</h3><p>Thêm các phần giới thiệu, hướng dẫn sử dụng hoặc đánh giá sản phẩm, kèm ảnh minh họa.</p>
        {content.sections.map((s,i)=><div className="pe-group" key={i}>
          <label>Tiêu đề phần<input value={s.heading} maxLength={200} onChange={e=>setContent(c=>({...c,sections:c.sections.map((v,j)=>i===j?{...v,heading:e.target.value}:v)}))}/></label>
          <label>Nội dung<textarea rows={6} value={s.text} maxLength={10000} onChange={e=>setContent(c=>({...c,sections:c.sections.map((v,j)=>i===j?{...v,text:e.target.value}:v)}))}/></label>
          <ProductImagePicker label={`Ảnh minh họa phần ${i+1}`} value={s.imageUrl??''} onBusy={changeUpload} onChange={url=>setContent(c=>({...c,sections:c.sections.map((v,j)=>i===j?{...v,imageUrl:url}:v)}))}/>
          <label>Chú thích ảnh<input value={s.imageCaption??''} maxLength={300} onChange={e=>setContent(c=>({...c,sections:c.sections.map((v,j)=>i===j?{...v,imageCaption:e.target.value}:v)}))}/></label>
          <button type="button" className="adm-secondary" onClick={()=>setContent(c=>({...c,sections:c.sections.filter((_,j)=>i!==j)}))}>Xóa phần nội dung</button>
        </div>)}
        {content.sections.length<20&&<button type="button" className="adm-secondary" onClick={()=>setContent(c=>({...c,sections:[...c.sections,{heading:'',text:'',imageUrl:null,imageCaption:''}]}))}>Thêm phần mô tả</button>}
      </section>
      {errors.length>0&&<div className="pe-errors" role="alert"><strong>Chưa thể lưu sản phẩm</strong><ul>{errors.map((e,i)=><li key={i}>{e}</li>)}</ul></div>}
      <footer className="adm-modal-footer pe-footer"><span>{uploads?'Đang tải ảnh…':busy?'Đang lưu sản phẩm…':published?'Sản phẩm sẽ hiển thị trên cửa hàng':'Sản phẩm được lưu ở trạng thái ẩn'}</span><button type="button" className="adm-secondary" onClick={onCancel}>Hủy</button><button type="submit" className="adm-primary">Lưu sản phẩm</button></footer>
    </fieldset>
  </form>;
}
