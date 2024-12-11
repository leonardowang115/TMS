/**
* 欧洲-WMS查询接口
* 描述: 1、TMS根据releaseBatch+customerPI+lot批量查询数据;TMS->WMS
* @param $ 包含参数releaseBatch, customerPiNo, lotNo;(暂时传输一个)
* @auth hss 20241210
*/
common.eu_wms_search_interface = function ($, releaseBatch, customerPiNo, lotNo) {
     //循环获取数据
      var totleMap = common.hashMap(); 
       //==分页参数===
      var pageMap = common.hashMap(); 
          pageMap.put("pageSize",1000);
          pageMap.put("pageNum",1);
      //==请求参数===
      var map = common.hashMap(); 
        if(releaseBatch!=null){
           map.put("releaseBatch",releaseBatch);//放货批次
        }
         if(customerPiNo!=null){
            map.put("customerPiNo",customerPiNo);//PI
         }
         if(lotNo!=null){
            map.put("lotNo",lotNo);//Lot No.
         }
      totleMap.put("pageDto",pageMap);  
      totleMap.put("wmsEuReservationInfo",map);   
      logger.info("===totleMap==="+common.toJson(totleMap));         
         //返回json
         var result = $.getSpringBean("AdapterProtocolService").output("", "wms_search_interface",totleMap);
         logger.info("===result==="+result);
         result= JSON.parse(result);
         var dataList = result.data.records;     
      //===循环处理提交记录====
     return dataList;
}


/*tasks.so_order_header_task_test1 = function ($, taskContext, args) {
   logger.info("=========eu_wms_search_interface=============");
     //调用头公共方法
     common.eu_wms_search_interface($, null, null, "DFVH893"); 
 }
*/  
