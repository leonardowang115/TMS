function logmsg(msg) {
    common.getLogger("zj_wms_interface.js").info(msg);
}
//srm自寄业务推送给wms的公共方法
common.zj_sp_send_to_wms_common=function ($,list){
    logmsg("===进来的list为"+common.toJson(list))
    list.forEach(function (item){
        var map=common.buildJsonBody($,item)
        logmsg("调用之前的参数为"+common.toJson(map));
        var result = $.getSpringBean("AdapterProtocolService").output(null, "zj_sp_send_to_wms", map);
        result= JSON.parse(result);
        if(result.success){
            $.queryService.createUpdate("tm_srm_shipping_advice").eq("id",item.id).set("push_wms","1").update();
        }
        //调用过公共日志接口方法
        common.insertInterfaceLogCommon ($,"tm_interface_log","zj_sp_send_to_wms","TBU-自寄业务同步wms", common.toJson(map), result, "WMS")
    })

}
//构造头数据
common.buildJsonBody=function($,item){
    var map=common.hashMap()
    var final_map=common.hashMap()
    map.put("syncIdentifier",item.push_wms=='1'?"U":(item.push_wms=='0'?"I":item.push_wms))
    map.put("sourceSystem","TMS")
    map.put("bolnumber",item.shipping_advice_no)
    map.put("executeBu","TBU")
    map.put("cOrderType1",item.order_type)
    map.put("cOrderType2",item.business_type)
    map.put("orderdate", common.isNullOrEmpty(item.loading_date)?null:common.formatDateTime(item.loading_date, 'yyyy-MM-dd'))
    map.put("cContainers",1)
    map.put("cContype",null)
    map.put("ref09",null)
    map.put("ref14",null)
    map.put("ref16",null)
    map.put("ref17",null)
    map.put("trailerowner",null)
    map.put("carrierphone",null)
    map.put("cAheadprint","0")
    var lines=$.queryService.select("tm_srm_packing_join_line").eq("sale_notices_id",item.id).findAll()
    var jk_lines=common.arrayList()
    lines.forEach(function (line){
        var line_map=common.hashMap()
        line_map.put("syncIdentifier",item.push_wms=='1'?"U":(item.push_wms=='0'?"I":item.push_wms))
        line_map.put("externlineno",line.pallet_number)
        line_map.put("cabinetNumber",line.st__box_code)
        line_map.put("cProjectcode",line.project_code)
        line_map.put("cProjectname",common.isNullOrEmpty(line.site_no)?line.project_name:(line.project_name+"-"+line.site_no))
        line_map.put("ref12",item.pi_number)
        line_map.put("cBatch",line.batch_no)
        line_map.put("cVolume1",line.volume_per_pallet)
        line_map.put("cVolume2",line.length)
        line_map.put("cVolume3",line.width)
        line_map.put("cVolume4",line.height)
        line_map.put("cWeight",line.total_weight)
        if(line.supplier_code=="56027" || line.supplier_code=="41030"){
            line.supplier_code="ZJGC";
        }
        line_map.put("cFromsupplier",line.supplier_code)
        line_map.put("carrieraddress1",line.source_destination)
        if(line.dest_supplier_code=="56027" || line.dest_supplier_code=="41030"){
            line.dest_supplier_code="ZJGC";
        }
        line_map.put("cTosupplier",line.dest_supplier_code)
        line_map.put("cCompany",item.customer_name)
        line_map.put("cContact1",item.dest_contact);//接收方联系人
        line_map.put("cPhone1",item.dest_phone);//接收方电话
        line_map.put("cAddress1",line.dest_location_description);
        line_map.put("externlineno2",line.line__line_id.substring(line.line__line_id.lastIndexOf('-') + 1));
        line_map.put("cPartno",line.line__item_goods);
        line_map.put("cSpecations",line.line__packing_specification);
        line_map.put("sku",line.line__product_name);
        line_map.put("originalqty",line.line__qty);
        line_map.put("cKgpcs",line.line__weight_per);
        line_map.put("cKgpcs",line.line__weight_per);
        line_map.put("cRemark",item.remark);
        line_map.put("cStorequre",item.storage_require);
        var suppler = $.queryService.select("md_supplier_query").eq("name",line.supplier).findAll();
        //原始供应商
        var cFromsupplierCode="";
        if(!common.isNullOrEmpty(line.initial_supplier_code)){
            cFromsupplierCode=line.initial_supplier_code;
        }else{
            cFromsupplierCode=suppler.size()>0?suppler.get(0).code:"";
        }
        if(cFromsupplierCode=="56027" || cFromsupplierCode=="41030"){
            cFromsupplierCode="ZJGC";
        }
        line_map.put("cFromsupplier1",cFromsupplierCode);//生产供应商
        jk_lines.add(line_map)
    })
    map.put("details",jk_lines)
    final_map.put("code","TMS_LOADING_PLAN")
    final_map.put("application","TMS")
    var list=common.arrayList()
    list.add(map)
    final_map.put("data",list)
    logmsg("===最终组装的接口为"+common.toJson(final_map))
    return final_map
}


//唛头信息推送给wms的公共方法
common.shipping_mark_send_to_wms_common=function ($,list,linesData){
    logmsg("===进来的list为"+common.toJson(list))
    logmsg("===进来的明细为"+common.toJson(linesData))
 /*   if(!common.isNullOrEmpty(linesData) && linesData.length>0){
        //没有全选则把明细挂到头上面
        list.forEach(function (item){
            var item_line_list=common.arrayList()
            linesData.forEach(function (line_item){
                if(!common.isNullOrEmpty(line_item.st__box_code) && line_item.sale_notices_id.toString()==item.id.toString()){
                    item_line_list.add(line_item)
                }
            })
            item.line_data=item_line_list
        })
    }
    logmsg("===组装后的list"+common.toJson(list))
    list.forEach(function (item){
        var map=common.buildShippingMarkJsonBody($,item)
        logmsg("调用之前的参数为"+common.toJson(map));
        var result = $.getSpringBean("AdapterProtocolService").output(null, "shipping_mark_sp_send_to_wms", map);
        result= JSON.parse(result);
        if(result.success){
            $.queryService.createUpdate("tm_srm_shipping_advice").eq("id",item.id).set("wms_shipping_mark","1").update();
            if(!common.isNullOrEmpty(item.line_data) && item.line_data.length>0){
                //根据勾选的明细进行拼接
                var line_datas=item.line_data
                var box_code_list=common.arrayList()
                line_datas.forEach(function (line_item){
                    box_code_list.add(line_item.st__box_code)
                })
                $.queryService.createUpdate("tm_srm_packing_join_line").eq("sale_notices_id",item.id).in("st__box_code",box_code_list).ne("wms_shipping_mark","2").set("wms_shipping_mark","1").update();
            }else{
                $.queryService.createUpdate("tm_srm_packing_join_line").eq("sale_notices_id",item.id).isNotNull("st__box_code").ne("wms_shipping_mark","2").set("wms_shipping_mark","1").update();
            }
        }
        //调用过公共日志接口方法
        common.insertInterfaceLogCommon ($,"tm_interface_log","shipping_mark_sp_send_to_wms","TBU-唛头同步wms", common.toJson(map), result, "WMS")
    })*/

}
//构造头数据
common.buildShippingMarkJsonBody=function($,item){
    var map=common.hashMap()
    var final_map=common.hashMap()
    map.put("syncIdentifier",item.wms_shipping_mark=='1'?"U":(item.wms_shipping_mark=='0'?"I":item.wms_shipping_mark))
    map.put("sourceSystem","TMS")
    map.put("bolnumber",item.shipping_advice_no)
    map.put("executeBu","TBU")
    map.put("cOrderType1",item.order_type)
    map.put("cOrderType2",item.business_type)
    map.put("orderdate", common.isNullOrEmpty(item.loading_date)?null:common.formatDateTime(item.loading_date, 'yyyy-MM-dd'))
    map.put("cContainers",1)
    map.put("cContype",null)
    /*map.put("ref09",null)
    map.put("ref14",null)
    map.put("ref16",null)
    map.put("ref17",null)
    map.put("trailerowner",null)
    map.put("carrierphone",null)*/
    if(item.incoterm && item.incoterm=='EXW'){
        map.put("cAheadprint","0")
    }else{
        map.put("cAheadprint","1")
    }
    var lines=$.queryService.select("tm_srm_packing_join_line").isNotNull("st__box_code").eq("sale_notices_id",item.id).findAll()
    if(!common.isNullOrEmpty(item.line_data) && item.line_data.length>0){
        //根据勾选的明细进行拼接
        var line_datas=item.line_data
        var box_code_list=common.arrayList()
        line_datas.forEach(function (line_item){
            box_code_list.add(line_item.st__box_code)
        })
        lines=$.queryService.select("tm_srm_packing_join_line").eq("sale_notices_id",item.id).in("st__box_code",box_code_list).findAll()
    }
    var jk_lines=common.arrayList()
    lines.forEach(function (line){
        var line_map=common.hashMap()
        line_map.put("syncIdentifier",line.wms_shipping_mark=='1'?"U":(line.wms_shipping_mark=='0'?"I":(line.wms_shipping_mark=='2'?"D":line.wms_shipping_mark)))
        line_map.put("externlineno",line.pallet_number)
        line_map.put("cabinetNumber",line.st__box_code)
        line_map.put("cProjectcode",line.project_code)
        line_map.put("cProjectname",common.isNullOrEmpty(line.site_no)?line.project_name:(line.project_name+"-"+line.site_no))
        line_map.put("ref12",item.pi_number)
        line_map.put("cBatch",line.batch_no)
        line_map.put("cVolume1",line.volume_per_pallet)
        line_map.put("cVolume2",line.length)
        line_map.put("cVolume3",line.width)
        line_map.put("cVolume4",line.height)
        line_map.put("cWeight",line.total_weight)
        line_map.put("ref09",line.st__container_no)
        line_map.put("ref14",line.st__seal_no)
        line_map.put("ref17",line.st__truck_no)
        line_map.put("trailerowner",line.st__driver_name)
        line_map.put("carrierphone",line.st__driver_tel)
        var customers;//销售业务无收货供应商，故用客户代替
        if(line.business_type.indexOf("调拨业务")>=0){
            customers = $.queryService.select("md_supplier_contact").eq("name",line.dest_supplier).findAll();
        }else{
            customers = $.queryService.select("md_customer_contact").eq("name",line.customer_name).findAll();
        }
        if(line.supplier_code=="56027" || line.supplier_code=="41030"){
            line.supplier_code="ZJGC";
        }
        line_map.put("cFromsupplier",line.supplier_code)
        line_map.put("carrieraddress1",line.source_destination)
        if(line.dest_supplier_code=="56027" || line.dest_supplier_code=="41030"){
            line.dest_supplier_code="ZJGC";
        }
        var tosupplier=customers.size()>0?customers.get(0).code:""
        if(tosupplier=="56027" || tosupplier=="41030"){
            tosupplier='ZJGC'
        }
        line_map.put("cTosupplier",tosupplier)
        line_map.put("cCompany",item.customer_name)
        line_map.put("cContact1",item.dest_contact);//接收方联系人
        line_map.put("cPhone1",item.dest_phone);//接收方电话
        line_map.put("cAddress1",line.dest_location_description);
        line_map.put("externlineno2",line.line__line_id.substring(line.line__line_id.lastIndexOf('-') + 1));
        line_map.put("cPartno",line.line__item_goods);
        line_map.put("cSpecations",line.line__packing_specification);
        line_map.put("sku",line.line__product_name);
        line_map.put("originalqty",line.line__qty);
        line_map.put("cKgpcs",line.line__weight_per);
        line_map.put("cKgpcs",line.line__weight_per);
        line_map.put("cRemark",item.remark);
        line_map.put("cStorequre",item.storage_require);
        var suppler = $.queryService.select("md_supplier_query").eq("name",line.supplier).findAll();
        //原始供应商
        var cFromsupplierCode="";
        if(!common.isNullOrEmpty(line.initial_supplier_code)){
            cFromsupplierCode=line.initial_supplier_code;
        }else{
            cFromsupplierCode=suppler.size()>0?suppler.get(0).code:"";
        }
        if(cFromsupplierCode=="56027" || cFromsupplierCode=="41030"){
            cFromsupplierCode="ZJGC";
        }
        line_map.put("cFromsupplier1",cFromsupplierCode);//生产供应商
        jk_lines.add(line_map)
    })
    map.put("details",jk_lines)
    final_map.put("code","TMS_LOADING_PLAN")
    final_map.put("application","TMS")
    var list=common.arrayList()
    list.add(map)
    final_map.put("data",list)
    logmsg("===最终组装的接口为"+common.toJson(final_map))
    return final_map
}
