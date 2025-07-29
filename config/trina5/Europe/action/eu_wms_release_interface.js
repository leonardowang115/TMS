/**
* 欧洲-WMS查询接口
* 描述: 1、TMS根据releaseBatch+customerPI+lot批量查询数据;TMS->WMS
* @param $  1、多个customerPI+releaseBatch组合,lotNo无值
            2、多个lotNo, customerPI和releaseBatch无值
* @auth hss 20241210
*/
common.eu_wms_search_interface = function ($, batchPiList, lotNoList, piList) {
     //循环获取数据
      var totleMap = common.hashMap();
      var returnPiList = common.arrayList();
       //==分页参数===
      var pageMap = common.hashMap();
          pageMap.put("pageSize",1000);
          pageMap.put("pageNum",1);
      //==请求参数===
      var map = common.hashMap();
        if(batchPiList && batchPiList.size()>0){
          for (var i = 0; i < batchPiList.length; i++) {
            if (!common.isNullOrEmpty(batchPiList[i].pi)) {
              if (batchPiList[i].pi.split('-').length > 4) {
                batchPiList[i].pi = batchPiList[i].pi.substring(batchPiList[i].pi.indexOf('-')+1)
              }
            }
          }
           map.put("releaseBatchPiList",batchPiList);//customerPI+releaseBatch组合数组
        }
         if(lotNoList && lotNoList.size()>0){
            map.put("lotNoList",lotNoList);//lotNo数组
         }

         if (piList && piList.size()>0) {
           for (var i = 0; i < piList.length; i++) {
             if (!common.isNullOrEmpty(piList[i].pi)) {
               if (piList[i].pi.split('-').length > 4) {
                 piList[i].pi = piList[i].pi.substring(piList[i].pi.indexOf('-')+1)
               }
             }
           }
            map.put("releaseBatchPiList",piList)
         }
       //两者都不能为空
      /* if(map.size() == 0){
         throw $.getProject().getMessageSourceAccessor().getMessage("response.eu_wms_search_interface.lotNo")

       }*/
      totleMap.put("pageDto",pageMap);
      totleMap.put("wmsEuReservationInfo",map);
      logger.info("===totleMap==="+common.toJson(totleMap));
         //返回json
         var result = $.getSpringBean("AdapterProtocolService").output("", "wms_search_interface",totleMap);
         logger.info("===result==="+result);
         result= JSON.parse(result);
         if(result.bizmsg =="SUCCESS"){
             result.code=200;
          }
        //调用过公共日志接口方法
        common.insertInterfaceLogCommon ($,"tm_interface_log","wms_search_interface","欧洲-WMS查询接口",common.toJson(totleMap),result,"WMS");

        var dataList = result.data.records;
         //如果返回空则直接返回空数组
         if(common.isNullOrEmptyNew(dataList)){
              return returnPiList;
         }
         //循环返回
          dataList.forEach(function(row){
             returnPiList.add(row)
          });

      //===循环处理提交记录====
     return returnPiList;
}


/*tasks.so_order_header_task_test1 = function ($, taskContext, args) {
   logger.info("=========eu_wms_search_interface=============");
   var list2 = common.arrayList();
   var list = common.arrayList();
   var map = common.hashMap()
   map.put("pi","TSW-A11043-2401-TSI-01678-30");
   map.put("releaseBatch","Lantania, S.A.U.-Batch2 靠架")
       list.add(map)
       logger.info(list)
       list2.add("GZAIH333")
       logger.info(list)
     //调用头公共方法
     common.eu_wms_search_interface($, common.arrayList(), list2);
 }
*/
