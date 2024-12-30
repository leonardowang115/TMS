/**
* TMS预配信息下发WMS
* 描述: 1、TMS->IPAAS->WMS; IPAAS预配信息下发WMS数据
* @param $ palletLits 托盘数组；
* @auth hss 20241227
*/
common.preplan_shipment_to_wms = function ($,  palletLits, syncIdentifier) {
    var wmsList = common.arrayList();
  //===托盘数据
  palletLits.forEach(function(row){ 
     //===查询物料数据
     var dataList =$.queryService.select("tm_srm_packing_line").eq("pack_information_id", row.id).findAll();
     dataList.forEach(function(line){ 
       var map = common.hashMap();//传输数据MAP
         //运单相关维度
          map.put("syncIdentifier", syncIdentifier);//同步标识
          map.put("SOURCE_SYSTEM","TMS");//上游系统名称
          map.put("EXTERNORDERKEY",row.srm_shipment_no);//预配编号(预配运单号)
          map.put("executeBu","TBU");//BU
         //托盘相关维度
          map.put("srmNum",row.pallet_number);//上游单据号（托盘号）
          map.put("C_PROJECTCODE",row.project_code);//项目编码
          map.put("C_PROJECTNAME","");//项目名称
          map.put("C_VOLUME1",row.volume_per_pallet);;//单件体积1.76
          map.put("C_VOLUME2",row.length+'*'+row.width+'*'+row.height);//单件长宽高
          map.put("C_WEIGHT",row.total_weight);//单件毛重
          map.put("C_FROMSUPPLIER",row.supplier);//供应商编码
          map.put("C_TOSUPPLIER","");//客户名称
        //查询tm_srm_packing_line物料相关维度
          map.put("EXTERNLINENO2",line.line_id);//物料行号
          map.put("SKU",line.product_name);//料号
          map.put("C_PARTNO",line.item_goods);//零件号
          map.put("C_SPECATIONS",line.packing_specification);//规格
          map.put("ORIGINALQTY",line.qty);//物料数量
          map.put("C_KGPCS",line.weight_per);//单支重量
          wmsList.add(map);
       });
    }); 
    var result = $.getSpringBean("AdapterProtocolService").output("", "preplan_shipment_interface", wmsList); 
    result= JSON.parse(result);
     //调用过公共日志接口方法
    common.insertInterfaceLogCommon ($,"tm_interface_log","preplan_shipment"," TMS预配信息下发WMS接口", common.toJson(wmsList), result, "WMS")
  
    return result; 
}
