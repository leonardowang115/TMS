function logmsg(msg) {
    common.getLogger("zj_wms_interface.js").info(msg);
}
//srm自寄业务推送给wms的公共方法
common.zj_sp_send_to_wms=function ($,list){
    logmsg("===进来的list为"+common.toJson(list))
    var push_list=common.arrayList()
    list.forEach(function (item){
        var map=common.buildJsonBody($,item)
        push_list.add(map)
    })
    //var result = $.getSpringBean("AdapterProtocolService").outputs(null, "zj_sp_send_to_wms", push_list);
}
//构造头数据
common.buildJsonBody=function($,item){
    var map=common.hashMap()
    map.put("syncIdentifier",item.push_wms=='1'?"U":(item.push=='0'?"I":item.push_wms))
    map.put("sourceSystem","TMS")
    map.put("bolnumber",item.shipping_advice_no)
    map.put("executeBu","TBU")
    map.put("cOrderType1",item.order_type)
    map.put("cOrderType2",item.business_type)
    map.put("orderdate",null)
    map.put("cContainers",1)
    map.put("cContype",null)
    map.put("ref09",null)
    map.put("ref14",null)
    map.put("ref16",null)
    map.put("ref17",null)
    map.put("trailerowner",null)
    map.put("carrierphone",null)
    var lines=$.queryService.select("tm_srm_packing_join_line").eq("sale_notices_id",item.id).findAll()
    var jk_lines=common.arrayList()
    lines.forEach(function (line){
        var line_map=common.hashMap()
        line_map.put("externlineno",line.pallet_number)
        line_map.put("externorderkey",line.st__box_code)
        line_map.put("cProjectcode",line.project_code)
        line_map.put("cProjectcode",line.project_name)
        line_map.put("ref12",item.pi_number)
        line_map.put("cBatch",line.batch_no)
        line_map.put("cVolume1",line.volume_per_pallet)
        line_map.put("cVolume2",line.length)
        line_map.put("cVolume3",line.width)
        line_map.put("cVolume4",line.height)
        line_map.put("cWeight",line.specification)
        if(line.supplier_code=="56027" || line.supplier_code=="41030"){
            line.supplier_code="ZJGC";
        }
        line_map.put("cFromsupplier",line.supplier_code)
        line_map.put("carrieraddress1",line.source_destination)
        if(line.dest_supplier_code=="56027" || line.dest_supplier_code=="41030"){
            line.dest_supplier_code="ZJGC";
        }
        line_map.put("cTosupplier",line.dest_supplier_code)
        line_map.put("cCompany",item.customer)
        line_map.put("cContact1",item.dest_contact);//接收方联系人
        line_map.put("cPhone1",item.dest_phone);//接收方电话
        line_map.put("cAddress1",line.dest_location_description);
        line_map.put("externlineno2",line.line__line_id);
        line_map.put("cPartno",line.line__item_goods);
        line_map.put("cSpecations",line.line__packing_specification);
        line_map.put("sku",line.line__product_name);
        line_map.put("originalqty",line.line__qty);
        line_map.put("cKgpcs",line.line__weight_per);
        line_map.put("cKgpcs",line.line__weight_per);
        line_map.put("cRemark",item.remark);
        line_map.put("cStorequre",item.storage_require);
        jk_lines.add(line_map)
    })
    map.put("lines",jk_lines)
    logmsg("===最终组装的接口为"+common.toJson(map))
}