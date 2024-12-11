/**
* 欧洲-WMS查询接口
* 描述: 1、TMS根据releaseBatch+customerPI+lot批量查询数据;TMS->WMS
* @param $ 包含参数releaseBatch, customerPiNo, lotNo;(暂时传输一个)
* @auth hss 20241210
*/
common.eu_wms_search_interface = function ($, releaseBatch, customerPiNo, lotNo) {
     //循环获取数据
      var returnList = common.arrayList();
      var wmsList = common.arrayList();
      var map = common.hashMap(); 
          map.put("releaseBatch",releaseBatch);//放货批次
          map.put("customerPiNo",customerPiNo);//PI
          map.put("lotNo",lotNo);//Lot No.
        wmsList.add(map)
         //返回json
         var result = $.getSpringBean("AdapterProtocolService").output("", "wms_search_interface",wmsList);
         logger.info("result==="+result);
         result= JSON.parse(result);
       var dataList = result.data;
       //===循环处理提交记录====
      dataList.forEach(function(row){  
         returnList.addAll(row.result);
      });

     return returnList;
}


tasks.so_order_header_task_test = function ($, taskContext, args) {
   logger.info("=========eu_wms_search_interface=============");
     //调用头公共方法
     common.eu_wms_search_interface($, orgId); 
 }  
 tasks.so_order_header_task.transaction = true;//加入事务控制