/**
* TMS签收结果下发WMS
* 描述: 1、TMS->IPAAS->WMS; IPAAS签收结果下发WMS数据
* @param $ signList 签收数组；
* @auth hss 20250102
*/
common.sign_result_to_wms = function ($,  signList, syncIdentifier) {
    var wmsList = common.arrayList();
  //===签收信息
  signList.forEach(function(row){ 
            var map = common.hashMap();//传输数据MAP
            //签收相关维度
            map.put("syncIdentifier", syncIdentifier);//同步标识
            map.put("SOURCE_SYSTEM","TMS");//上游系统名称
            map.put("EXTERNORDERKEY",row.shipment_no);//运单号
            map.put("srmNum",row.srm_num);//上游单据号（托盘号）
            map.put("OutboundNum",row.out_no);//出库单号
            map.put("C_PROJECTCODE",row.project);//项目编码
            map.put("C_FROMSUPPLIER",row.shipper_no);//发出方编码
            map.put("C_TOSUPPLIER",row.recipient_no);//接收方编码
            map.put("EXTERNLINENO2","");//物料行号
            map.put("SKU","");//料号
            map.put("SHIPPEDQTY","");//天合发货数量
            map.put("C_RECEIPTQTY","");//客户签收数量
          wmsList.add(map);

    }); 
    var result = $.getSpringBean("AdapterProtocolService").output("", "sign_result_interface", wmsList); 
    result= JSON.parse(result);
     //调用过公共日志接口方法
    common.insertInterfaceLogCommon ($,"tm_interface_log","sign_result_to_wms","TMS签收结果下发WMS接口", common.toJson(wmsList), result, "WMS")
  
    return result; 
}
