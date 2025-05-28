var ReportData = Java.type("logwire.core.meta.report.ReportData")
/**
* 新增运单事件
* 描述: 1、组件国内运单--如果托数做调整，需要重新并自己调用计费
* @param $
* @auth hss 20241120
*/
eventHandlers.tm_shipment_update_before = function ($, event) {
    logger.info("===================开始执行》获取运单信息========================")
    var origData = event.data.originalData;//原始数据
    var data = event.data.data;//更新数据
    var sendList=[];//定义object数组    
    //判断国内、组件
    if(data.execute_bu=="CMBU" && data.order_type.indexOf("国内")>=0){
        logger.info("222=="+data.pallets+"=="+origData.pallets)
       //判断托数是否一致
       if(data.pallets!=origData.pallets){
           sendList.push(data);
          //异步调用费率方法
        $.createTaskExecutor('updataPalletBillTask').execute(sendList);
       }
    }
}


/**
 * 异步定时任务。
 * @param {*} $
 * @auth hss 20250418
 */
tasks.updataPalletBillTask = function($, taskContext, args) {
	logger.info("====执行异步定时定时任务=====")
      var shipmentList = common.arrayList();
        try {
            for (var i = 0; i < args.length; i++) {
                shipmentList.add(args[i]);
            }
           //调用计费方法
            common.tm_shipment_billing($, shipmentList);
        } catch (e) {
            logger.info("====修改托数计费方法:"+e)
        }
	

}