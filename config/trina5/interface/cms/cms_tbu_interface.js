/**
* 发货明细--发货明细推送CMS
* 描述: 1、TMS->IPAAS->CMS; 下放发货明细推送CMS
* @param $  提单->多个运单->多个托盘—>多个料号
* @auth hss 20250109
*/
common.cms_tbu_delivery_details = function ($, shipmentList) {
        var logger = common.getLogger("===========cms_tbu_delivery_details");
           var totleList = common.arrayList();
           var headMap = common.hashMap();
           var headerSend = common.hashMap();
               headMap.put("ContainersNum","1"); 
        //循环获取数据shipment_type =3、6、7
        shipmentList.forEach(function(row){
          var totleArr = common.arrayList();
          var detailArr = common.arrayList();
             headMap.put("BlNo",row.bl_no);//提单号
             headMap.put("ProjectName",row.project_code);//项目名
             headMap.put("Equipment",row.equipment_group);//箱型
             headMap.put("VolumePerPallet",row.volume);//体积
             headMap.put("ContainerNo",row.shipment_no);//集装箱号(运单)
             headMap.put("SealNo",row.seal_no);//铅封号
             headMap.put("TotalWeight",row.weight);//毛重
             
           //获取托盘信息
           var orlines =$.queryService.select("tm_shipment_line").eq("shipment_id", row.id).findAll();
           orlines.forEach(function(pallt){
               var list = common.arrayList();
                 //获取托盘下的物料明细
                var obItemList =$.queryService.select("tm_shipment_item").eq("shipment_line_id", pallt.id).findAll();
                obItemList.forEach(function(itm){
                     var liMap = common.hashMap();
                         liMap.put("RefSeqNo","");//相同托标识
                         liMap.put("ProductCode",itm.product_name);//料号（货物品名）
                         liMap.put("ItemGoods",itm.item_goods);//零件号
                         liMap.put("PackingSpecification",itm.packing_specification);//包装规格
                         liMap.put("WeightPer",itm.weight_per);//单支重量
                         liMap.put("PieceNum",itm.qty);//单件数量
                         liMap.put("Qty",0);//总数量 = 单件数量 * 总托数
                         liMap.put("PieceQty",0);//总托数(不同托盘下，相同明细的数量) 
                         liMap.put("NetWeight",itm.net_weight);//净重
                         liMap.put("Length",pallt.length);//长mm
                         liMap.put("Width",pallt.width);//宽mm
                         liMap.put("Height",pallt.height);//高mm
                      list.add(liMap);
                });
                totleArr.add(list);//汇总一个运单的所有托下相关信息
            });  
            //调用公共方法,求一个运单下不同托盘，明细是否一致。如果一致，则保留一条，并条数。
            var merged = common.mergeAndCount(totleArr);
            logger.info("merged==========="+merged)
            merged.forEach(function(meg){
                   var itemList=meg.array;//料号数组 
                   var PieceQty=meg.count;//托数
                   var palletId=meg.pjName;//相同托标识
                   var PieceNum= meg.PieceNum;//单件数量
                   itemList.forEach(function(lh){
                         lh.put("Qty",PieceNum * PieceQty );//总数=件数*每件数量
                         lh.put("PieceQty",PieceQty);
                         lh.put("RefSeqNo",palletId);
                     detailArr.add(lh);
                })
             })
           headerSend.put("Header",headMap);
           headerSend.put("Items",detailArr)
           totleList.add(headerSend);
       });
       logger.info("totleList==="+common.toJson(totleList));
     var result = $.getSpringBean("AdapterProtocolService").outputs("", "cms_delivery_details_interface",totleList);
     logger.info("result==="+result);
     result= JSON.parse(result);
     //调用过公共日志接口方法
    common.insertInterfaceLogCommon ($,"tm_interface_log","cms_tbu_delivery_interface","发货明细推送CMS接口",common.toJson(totleList),result,"CMS");
}

//判断是否相等
common.cms_is_equal =function (arr1, arr2) {
     return arr1.length === arr2.length && JSON.stringify(arr1.sort()) === JSON.stringify(arr2.sort());
}

//判断数组是否相等，相等的合并并计数。
common.mergeAndCount = function(arrays) {
var map = common.hashMap();
     var list = common.arrayList();
     arrays.forEach(function(curr){
         var key = JSON.stringify(curr);//sort排序并定义key
         if (!map[key]) {
          //生成拼接字符串
          var name=curr.length>0?curr[0].ProductCode:"";
          for(var i=1;i<curr.length;i++){
               name = curr[i].ProductCode + '|' + name;
          }
             map[key] = { array: curr, count: 1 , pjName: name};//增加计数
         } else {
             map[key].count++;//初始化计数为1
         }
     });
    //定义返回参数数据
     for (var key in map) {
      var returnMap = common.hashMap();
          returnMap.put("array",map[key].array);
          returnMap.put("count",map[key].count);
          returnMap.put("pjName",map[key].pjName);
          list.add(returnMap);
     }
     return list
 }

 //====定时任务,定时执行传输SRM基础数据=====
tasks.tms_to_srm_basic1111_task = function ($, taskContext, args) {
     var totleArr = [];
   /*  var arrays = [[1, 2], [2, 1], [1, 2], [3, 4]];
    for(var i=0; i<arrays.length; i++){
        totleArr.push(arrays[i]);
    } 
    logger.info("totleArr==========="+totleArr)
     var merged = common.mergeAndCount(totleArr);
    logger.info("merged==========="+merged)*/

   var map=common.hashMap();
    map.put("id","781338187779145728")
    var list = common.arrayList();
        list.add(map)
     common.cms_tbu_delivery_details($, list);
}
tasks.tms_to_srm_basic1111_task.transaction = true;
/*
var itmMap = common.hashMap();
     itmMap.put("pallt","");//相同托标识
     itmMap.put("productCode",itm.product_name);//料号（货物品名）
     itmMap.put("itemGoods",itm.item_goods);//零件号
     itmMap.put("packingSpecification",itm.packing_specification);//包装规格
     itmMap.put("weightPer",itm.weight_per);//单支重量
     itmMap.put("pieceNum",itm.qty);//单件数量
     itmMap.put("qty","");//总数量 = 单件数量 * 总托数
     itmMap.put("pieceQty","");//总托数(不同托盘下，相同明细的数量) 
     itmMap.put("netWeigh",itm.net_weight);//净重
     itmMap.put("length","");//长mm
     itmMap.put("width","");//宽mm
     itmMap.put("height","");//高mm
     list.add(itmMap);
*/