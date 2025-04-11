var MD5Utils = Java.type("tools.MD5Utils");
/**
* 承运商、产品供应商--erp供应商/承运商基础信息表下放接口
* 描述: 1、ERP->TMS; erp下放承运商和产品供应商基础数据
* @param $
* @auth hss 20241113
*/
httpHandlers.customer_supplier_basic= {
    post: function ($, httpRequest, httpResponse) {
        var logger = common.getLogger("===========customer_supplier_basic");
        var jsonText;//接收参数
        //返回报文map
        var respData = common.hashMap()
        try {
          $.doInNewTransaction(function (status) {
            var map = common.hashMap();
            //获取上游IPAAS传输过来的供应商信息
             jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
           //logger.info("==============jsonText================" + jsonText)
            //增加报文原始信息存储
            if (common.isNullOrEmptyNew(jsonText)) {
                throw "报文信息为空";
            }
          
            var rowDate = common.base64String(jsonText);//解密报文信息
            var row= JSON.parse(rowDate);    
            logger.info("row==="+row) 
            //=========获取json中的参数============
            var locationId = row.locationid;//简称
            var locationName = row.locationname;//供应商/承运商名称
            var locationType = row.location_type;//类型
            var erpId = row.erpid;//erpID
            var address = row.address;//地址
            var countryId = row.countryid;//国家ID
            var city = row.city;//城市
            var province = row.province;//省份
            var linkMan = row.linkman;//联系人
            var tel = row.tel;//电话
            var email = row.email;//邮箱
            var erpCode = row.erp_code;//erp代码
            var isActive = row.is_active;//是否生效
          
         //==根据类型判断是新增承运商还是供应商: Y是承运商, N是产品供应商
         var type;
          var gkMap = common.hashMap();
              gkMap.put("refer_id",erpId); //erpID
              gkMap.put("code",erpCode); //erp代码
              gkMap.put("name",locationId); //简称
              gkMap.put("full_name",locationName); //供应商/承运商全称
              gkMap.put("description",address); //详细地址
              gkMap.put("country_code",countryId); //国家
              gkMap.put("city_code",city); //城市
              gkMap.put("province",province);//省份
              gkMap.put("data_source","ERP");//数据来源
              if(common.isNullOrEmptyNew(isActive)){
                    isActive="1";
              }
              gkMap.put("is_active",isActive);//是否生效
              gkMap.put("cmbu",1);//是否组件参与者
              gkMap.put("tbu",1);//是否支架参与者
              gkMap.put("mmbu",1);//是否主材参与者
              gkMap.put("esbu",1);//是否储能参与者
              if(locationType=="Y"){
                  type="carrier";
              }else if(locationType=="N"){
                  type="supplier";
              }
              gkMap.put("type",type);
            //====查询承运商和供应商数据是否存在===
            var data = $.queryService.select("md_party").eq("refer_id",erpId).eq("type",type).findAll("id");
            var carrierId;
             if(data.size()==0){
                carrierId= gkMap.id;//获取id
                gkMap.put("srm_status","I");//SRM状态
                $.queryService.insert("md_party",gkMap);
             }else{
               gkMap.put("srm_status","U");//SRM状态
               $.queryService.createUpdate("md_party").set(gkMap).eq("refer_id", erpId).eq("type",type).update(); 
               carrierId =data.get(0).id;
             }
             logger.info("carrierId=============="+carrierId)
           //=====查询参与者联系人======
           var contactMap = common.hashMap();
               contactMap.put("name",linkMan);//联系人
               contactMap.put("phone",tel);//联系电话手机
               contactMap.put("email",email);//邮箱
               contactMap.put("type","party_contact");//类型：参与者联系人
               contactMap.put("cmbu",1);//是否组件参与者
               contactMap.put("tbu",1);//是否支架参与者
               contactMap.put("mmbu",1);//是否主材参与者
               contactMap.put("esbu",1);//是否储能参与者
               contactMap.put("is_active",1);//数据来源
               contactMap.put("party_id",carrierId);//承运商/供应商
               contactMap.put("party_code",erpCode);
               contactMap.put("party_name",locationId);
               contactMap.put("data_source","ERP");
               
             //====每次新增或者修改时候，删除非人工新建的承运商或供应商的联系人。在进行插入===
             $.queryService.delete('md_party_contact_query').eq("party_code",erpCode).eq("data_source","ERP").execute();

              //判断更新或者新增
             if((!common.isNullOrEmptyNew(tel) || !common.isNullOrEmptyNew(email))){
                 $.queryService.insert("md_party_contact_query",contactMap);
              }   
            });  
          //定义返回数据参数
          respData.put("code",'200');
          respData.put("MessageType",'success');
          respData.put("Message",'调用成功');
         //返回报文
         httpResponse.addHeader('Content-Type', 'application/json');
         httpResponse.writer.println(common.toJson(respData));
            
      } catch (e) {
            logger.info("错误信息~~~~~~~~~~~~~~~~~~~~~" + e);
            //构造返回数据
             respData.put("code","400");
             respData.put("MessageType",'faile');
             respData.put("Message",'调用失败:'+e);
            httpResponse.addHeader('Content-Type', 'application/json'); 
            httpResponse.writer.println(common.toJson(respData));
        }
     //调用过公共日志接口方法
     common.insertInterfaceLogCommon ($,"tm_interface_log","customer_supplier_basic","供应商/承运商信息接口下放",jsonText,respData,"ERP")
    }
}
httpHandlers.customer_supplier_basic.user = "DEFAULT.ADMIN"
httpHandlers.customer_supplier_basic.transaction = true




