
// 汇总回单的图片到运单上面--lw_pod
eventHandlers.tm_lw_pod_update_after = function ($, event) {
    var header = event.data.data;
     logger.info("header.execute_bu=============="+header.execute_bu)
     var mapDel=common.hashMap();
    //只处理TBU直接的回单信息
    if (header.execute_bu == 'TBU') {
        if(!common.isNullOrEmptyNew(header.image_group)){
            var map=common.hashMap();
            var imageGroup = "";
            var signStatus= "";
            //根据回单查找运单 shipment_gid和 attribute13相同的POD上传记录
            var podList = $.queryService.select("tm_lw_pod").eq('shipment_no',header.shipment_no).findAll()
            var singS=0;
            podList.forEach(function(pod){
                //图片链接合并,POD数量合计,状态更新
                if (!common.isNullOrEmptyNew(pod.image_group)) {
                    imageGroup += pod.image_group + "|"
                }
                if(pod.sign_status=="异常签收"){
                    singS+=1;
                }
            })
            if(singS>0){
                signStatus="异常签收"
            }else{
                signStatus="正常签收"
            }
            //if(imageGroup) imageGroup = imageGroup.substring(0,imageGroup.length-1)
            //更新到图片、签收状态
            if (imageGroup) {
                imageGroup = imageGroup.substring(0,imageGroup.length-1)
                map.put("pod_file",imageGroup);//图片文件
                map.put("sign_status",signStatus);//签收状态
                if (!common.isNullOrEmptyNew(header.sign_time)) {
                    map.put("pod_upload_time",header.sign_time);//最后签收时间
                }
             // 只更新拖车段和陆运段
            $.queryService.createUpdate("tm_shipment").set(map).eq("shipment_no",header.shipment_no).in("shipment_type","2,1").update();
        }

       }else{
            //如果不存在图片,且syncIdentifier等于删除
            if(header.sign_qty==0 && header.sign_status==null){
                mapDel.put("pod_file",null);//图片文件
                mapDel.put("sign_status",null);//签收状态
                mapDel.put("pod_upload_time",null);//最后签收时间
                // 只更新拖车段和陆运段
                $.queryService.createUpdate("tm_shipment").set(mapDel).eq("shipment_no",header.shipment_no).in("shipment_type","2,1").update();
            }
       }
    }
}


// 删除回单时候，统计回单数量
eventHandlers.tm_lw_pod_delete_after = function ($, event) {
    var header = event.data.data;
   //只处理TBU直接的回单信息
   if (header.execute_bu == 'CMBU') {
        //调用生成回单个数方法
        common.updateShipmentPodNumber($, header.shipment_no, null);
   }
}
