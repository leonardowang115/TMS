/**
* TMS同步单签状态 Salesforce
* 描述: 1、TMS->IPAAS->Salesforce;
        TMS传递ERP SO Number,SF根据ERP SO Number查询到订单关联的DR上的所有附件与订单上的合同双签附件,返回附件链接
* @param $ soNumberList 签收数组；
* @auth hss 20250102
*/
common.synchronized_sign_to_salesforce = function ($, soNumberList) {
     //===签收信息
    var map = common.hashMap();//传输数据MAP
        map.put("erpSONumber", soNumberList);//同步标识
    var returnM=null;
    logger.info("map============="+common.toJson(map))    
    var result = $.getSpringBean("AdapterProtocolService").output("", "synchronized_sign_interface", map); 
    logger.info("result============="+common.toJson(result))
    result= JSON.parse(result);
    if(result.code="SUCCESS"){
       result.code='200'
       returnM = result.data
    }
    logger.info("data============="+result.data)
     //调用过公共日志接口方法
    common.insertInterfaceLogCommon ($,"tm_interface_log","sign_result_to_wms","TMS签收结果下发WMS接口", common.toJson(map), result, "WMS")
    return returnM; 
}


//====测试所用=====
tasks.tms_to_salesforce_task = function ($, taskContext, args) {
  logger.info("=========同步单签状态数据=============");
  var list = common.arrayList();
      list.add("27787971");
      list.add("27787972");
   common.synchronized_sign_to_salesforce($, list);
}
tasks.tms_to_salesforce_task.transaction = true;